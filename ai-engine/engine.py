
import json
import sys
import math

from collections import defaultdict
from datetime import datetime, timedelta, timezone


# ============================================
# SMARTSTOCK AI ENGINE CONFIGURATION
# ============================================

IST = timezone(timedelta(hours=5, minutes=30))

HISTORY_DAYS = 28
FORECAST_DAYS = 7
MIN_HISTORY_DAYS = 7


# ============================================
# GENERAL UTILITIES
# ============================================

def number(value, default=0):

    try:
        result = float(value)

        if not math.isfinite(result):
            return default

        return result

    except (TypeError, ValueError):
        return default


def parse_date(value):

    if not value:
        return None

    try:
        result = datetime.fromisoformat(
            str(value).replace("Z", "+00:00")
        )

        if result.tzinfo is None:
            result = result.replace(
                tzinfo=timezone.utc
            )

        return result.astimezone(IST).date()

    except (ValueError, TypeError):
        return None


# ============================================
# DETERMINE AVAILABLE SALES HISTORY
# ============================================

def history_window(payload, sales, today):

    start = today - timedelta(days=HISTORY_DAYS)

    shop_created = parse_date(
        payload.get("shopCreatedAt")
    )

    if shop_created:
        start = max(
            start,
            shop_created + timedelta(days=1)
        )

    if not payload.get("historyComplete", False):

        available_dates = [
            parse_date(sale.get("createdAt"))
            for sale in sales
        ]

        available_dates = [
            date for date in available_dates
            if date is not None
        ]

        if available_dates:
            start = max(
                start,
                min(available_dates) +
                timedelta(days=1)
            )

        else:
            start = today

    days = max(
        0,
        (today - start).days
    )

    return start, days


# ============================================
# PREPARE DAILY PRODUCT SALES
# ============================================

def prepare_sales(sales, start, today):

    product_sales = defaultdict(
        lambda: defaultdict(float)
    )

    for sale in sales:

        sale_date = parse_date(
            sale.get("createdAt")
        )

        if not sale_date:
            continue

        if not start <= sale_date < today:
            continue

        lines = sale.get("lines", [])

        if not isinstance(lines, list):
            continue

        for line in lines:

            product_id = line.get("productId")

            quantity = number(
                line.get("quantity")
            )

            if product_id and quantity > 0:

                product_sales[product_id][
                    sale_date
                ] += quantity

    return product_sales


# ============================================
# DEMAND FORECASTING
# ============================================

def forecast_demand(daily_sales, start, days):

    if days < MIN_HISTORY_DAYS:

        return {
            "available": False,
            "confidence": "insufficient-data",
            "averageDailyDemand": None,
            "forecast7Days": None,
            "trend": "unknown",
            "unitsSold": sum(daily_sales.values())
        }

    values = [

        daily_sales.get(
            start + timedelta(days=index),
            0
        )

        for index in range(days)
    ]

    average = sum(values) / days

    recent_values = values[-7:]

    recent_average = (
        sum(recent_values) /
        len(recent_values)
    )

    # Give recent sales slightly higher weight.

    predicted_daily_demand = (
        average * 0.6 +
        recent_average * 0.4
    )

    previous_values = values[:-7]

    trend = "insufficient-comparison"

    if previous_values:

        previous_average = (
            sum(previous_values) /
            len(previous_values)
        )

        if previous_average == 0:

            trend = (
                "increasing"
                if recent_average > 0
                else "stable"
            )

        elif recent_average > previous_average * 1.2:
            trend = "increasing"

        elif recent_average < previous_average * 0.8:
            trend = "decreasing"

        else:
            trend = "stable"

    active_days = sum(
        1 for value in values
        if value > 0
    )

    confidence = "low"

    if days >= 21 and active_days >= 10:
        confidence = "moderate"

    return {
        "available": True,

        "averageDailyDemand":
            round(predicted_daily_demand, 3),

        "forecast7Days":
            math.ceil(
                predicted_daily_demand *
                FORECAST_DAYS
            ),

        "unitsSold": sum(values),

        "activeSalesDays": active_days,

        "trend": trend,

        "confidence": confidence
    }


# ============================================
# PRODUCT INTELLIGENCE
# ============================================

def analyse_product(
    product,
    product_sales,
    start,
    days,
    today
):

    product_id = product.get("id")

    name = product.get(
        "name",
        "Unnamed product"
    )

    quantity = max(
        0,
        int(number(product.get("quantity")))
    )

    reorder = max(
        1,
        int(number(product.get("reorder"), 5))
    )

    cost = max(
        0,
        int(number(product.get("cost")))
    )

    created = parse_date(
        product.get("createdAt")
    )

    product_start = start

    if created:
        product_start = max(
            start,
            created + timedelta(days=1)
        )

    product_days = max(
        0,
        (today - product_start).days
    )

    daily_sales = product_sales.get(
        product_id,
        {}
    )

    daily_sales = {
        date: units
        for date, units in daily_sales.items()
        if product_start <= date < today
    }

    forecast = forecast_demand(
        daily_sales,
        product_start,
        product_days
    )

    recommendations = []

    risk = "healthy"

    if quantity == 0:

        risk = "critical"

        recommendations.append(
            "Product is out of stock. Review replenishment."
        )

    elif quantity <= reorder:

        risk = "high"

        recommendations.append(
            "Current stock is below or at the reorder threshold."
        )

    estimated_stockout = None

    forecast_quantity = forecast.get(
        "forecast7Days"
    )

    if forecast["available"]:

        daily_demand = forecast[
            "averageDailyDemand"
        ]

        if daily_demand > 0:

            estimated_stockout = round(
                quantity / daily_demand,
                1
            )

            if estimated_stockout <= 3:

                if risk != "critical":
                    risk = "high"

                recommendations.append(
                    "Stock may run out within approximately three days."
                )

            elif estimated_stockout <= 7:

                if risk == "healthy":
                    risk = "medium"

                recommendations.append(
                    "Review stock requirements for the coming week."
                )

    # ========================================
    # SMART REORDER RECOMMENDATION
    # ========================================

    if forecast_quantity is not None:

        target_stock = (
            forecast_quantity + reorder
        )

    else:

        target_stock = reorder

    suggested_purchase = max(
        0,
        target_stock - quantity
    )

    # ========================================
    # SLOW-MOVING PRODUCT DETECTION
    # ========================================

    slow_moving = False

    if (
        forecast["available"] and
        product_days >= 21 and
        quantity > reorder and
        forecast["unitsSold"] == 0
    ):

        slow_moving = True

        recommendations.append(
            "No recorded sales during the available history. "
            "Review demand before ordering more stock."
        )

        suggested_purchase = 0

    # ========================================
    # EXPIRY ANALYSIS
    # ========================================

    expiry = parse_date(
        product.get("expiry")
    )

    days_to_expiry = None

    if expiry and quantity > 0:

        days_to_expiry = (
            expiry - today
        ).days

        if days_to_expiry < 0:

            risk = "critical"

            recommendations.append(
                "Product has expired. Remove expired units "
                "from saleable inventory."
            )

            suggested_purchase = 0

        elif days_to_expiry <= 7:

            if risk == "healthy":
                risk = "medium"

            recommendations.append(
                "Product expires within seven days. "
                "Review remaining stock before purchasing."
            )

            suggested_purchase = 0

    if not forecast["available"]:

        recommendations.append(
            "Insufficient sales history for reliable demand forecasting."
        )

    if not recommendations:

        recommendations.append(
            "No immediate inventory intervention indicated."
        )

    return {

        "productId": product_id,

        "name": name,

        "category":
            product.get("category") or "Uncategorized",

        "currentStock": quantity,

        "reorderLevel": reorder,

        "stockValue": quantity * cost,

        "risk": risk,

        "historyDays": product_days,

        "forecast": forecast,

        "estimatedStockoutDays":
            estimated_stockout,

        "suggestedPurchaseQuantity":
            suggested_purchase,

        "estimatedPurchaseCost":
            suggested_purchase * cost,

        "slowMoving": slow_moving,

        "daysToExpiry": days_to_expiry,

        "recommendations": recommendations
    }


# ============================================
# COMPLETE BUSINESS ANALYSIS
# ============================================

def analyse_business(payload):

    if not isinstance(payload, dict):
        raise ValueError("Invalid analysis input")

    products = payload.get("products", [])
    sales = payload.get("sales", [])

    if not isinstance(products, list):
        raise ValueError("Products must be an array")

    if not isinstance(sales, list):
        raise ValueError("Sales must be an array")

    today = datetime.now(IST).date()

    start, days = history_window(
        payload,
        sales,
        today
    )

    product_sales = prepare_sales(
        sales,
        start,
        today
    )

    results = [

        analyse_product(
            product,
            product_sales,
            start,
            days,
            today
        )

        for product in products
        if product.get("active", True)

    ]

    risk_priority = {
        "critical": 0,
        "high": 1,
        "medium": 2,
        "healthy": 3
    }

    results.sort(
        key=lambda item: (
            risk_priority[item["risk"]],
            item["name"].lower()
        )
    )

    critical = [
        item for item in results
        if item["risk"] == "critical"
    ]

    high_risk = [
        item for item in results
        if item["risk"] == "high"
    ]

    reorder_products = [
        item for item in results
        if item["suggestedPurchaseQuantity"] > 0
    ]

    slow_products = [
        item for item in results
        if item["slowMoving"]
    ]

    forecastable = [
        item for item in results
        if item["forecast"]["available"]
    ]

    recommendations = []

    if critical:

        recommendations.append({

            "priority": "critical",

            "title": "Immediate inventory attention",

            "message":
                f"{len(critical)} products have critical stock "
                "or expiry risks. Review them first."
        })

    if reorder_products:

        recommendations.append({

            "priority": "high",

            "title": "Review replenishment",

            "message":
                f"{len(reorder_products)} products have "
                "suggested purchase quantities."
        })

    if slow_products:

        recommendations.append({

            "priority": "medium",

            "title": "Review slow-moving inventory",

            "message":
                f"{len(slow_products)} products have no "
                "recorded sales during their qualifying "
                "history window."
        })

    if days < MIN_HISTORY_DAYS:

        recommendations.append({

            "priority": "info",

            "title": "Build sales history",

            "message":
                "Continue recording real sales. Demand "
                "forecasts require sufficient history."
        })

    if not products:

        recommendations.append({

            "priority": "info",

            "title": "Create your inventory",

            "message":
                "Add actual products and record sales "
                "to unlock business intelligence."
        })

    return {

        "success": True,

        "engine": "SmartStock Statistical Intelligence",

        "version": "1.0.0",

        "generatedAt":
            datetime.now(timezone.utc).isoformat(),

        "historyDays": days,

        "forecastPeriodDays": FORECAST_DAYS,

        "summary": {

            "totalProducts": len(results),

            "criticalProducts": len(critical),

            "highRiskProducts": len(high_risk),

            "reorderProducts": len(reorder_products),

            "slowMovingProducts": len(slow_products),

            "forecastableProducts": len(forecastable),

            "estimatedRestockingCost": sum(
                item["estimatedPurchaseCost"]
                for item in reorder_products
            )
        },

        "products": results,

        "recommendations": recommendations,

        "limitations": [

            "Forecasts use available historical sales.",

            "Forecasts are estimates, not guaranteed demand.",

            "Stockout periods may suppress recorded sales.",

            "Purchase costs use current recorded unit costs.",

            "All monetary values are in paise."
        ]
    }


# ============================================
# NODE.JS COMMUNICATION
# ============================================

def main():

    try:

        payload = json.load(sys.stdin)

        result = analyse_business(payload)

        print(
            json.dumps(
                result,
                ensure_ascii=True,
                allow_nan=False
            )
        )

    except Exception as error:

        print(
            json.dumps({

                "success": False,

                "error": str(error)

            })
        )

        sys.exit(1)


if __name__ == "__main__":
    main()
