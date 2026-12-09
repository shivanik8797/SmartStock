
import { useEffect, useState } from "react";

import {
    Page,
    Card,
    Empty
} from "../components.jsx";

import {
    api,
    useStore
} from "../services.jsx";

import { AiCopilot } from "./AiCopilot.jsx";

// ==========================================
// SHARED STYLES
// ==========================================

const gridStyle = {
    display: "grid",
    gridTemplateColumns:
        "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
    gap: "16px"
};

const stackStyle = {
    display: "grid",
    gap: "16px"
};

const buttonStyle = {
    padding: "10px 16px",
    borderRadius: "8px",
    border: "1px solid currentColor",
    background: "transparent",
    color: "inherit",
    cursor: "pointer"
};

const searchStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    marginBottom: "16px",
    borderRadius: "8px",
    background: "transparent",
    color: "inherit",
    border: "1px solid rgba(128,128,128,0.35)",
    outlineOffset: "3px"
};

// ==========================================
// DATA FORMATTING
// ==========================================

function labelFor(key) {
    return String(key)
        .replace(
            /([a-z0-9])([A-Z])/g,
            "$1 $2"
        )
        .replace(/[_-]/g, " ")
        .replace(
            /^./,
            value => value.toUpperCase()
        );
}

function formatValue(value) {
    if (
        value === null ||
        value === undefined
    ) {
        return "Not available";
    }

    if (typeof value === "boolean") {
        return value ? "Yes" : "No";
    }

    if (typeof value === "number") {
        return Number.isFinite(value)
            ? value.toLocaleString("en-IN", {
                maximumFractionDigits: 4
            })
            : "Not available";
    }

    return String(value);
}

// ==========================================
// RECURSIVE DATA DISPLAY
// ==========================================

function DataValue({ value }) {

    if (Array.isArray(value)) {

        if (!value.length) {
            return (
                <span>
                    No data available
                </span>
            );
        }

        return (
            <div style={stackStyle}>
                {value.map((item, index) => (
                    <DataValue
                        key={index}
                        value={item}
                    />
                ))}
            </div>
        );
    }

    if (
        value &&
        typeof value === "object"
    ) {

        const entries = Object.entries(value);

        if (!entries.length) {
            return (
                <span>
                    No data available
                </span>
            );
        }

        return (
            <div style={stackStyle}>

                {entries.map(([key, item]) => (

                    <div key={key}>

                        <small
                            style={{
                                opacity: 0.7
                            }}
                        >
                            {labelFor(key)}
                        </small>

                        <div
                            style={{
                                marginTop: "5px"
                            }}
                        >
                            <DataValue
                                value={item}
                            />
                        </div>

                    </div>

                ))}

            </div>
        );
    }

    return (
        <span
            style={{
                overflowWrap: "anywhere"
            }}
        >
            {formatValue(value)}
        </span>
    );
}

// ==========================================
// AI BUSINESS SUMMARY
// ==========================================

function Summary({ summary }) {

    const entries =
        summary &&
        typeof summary === "object"
            ? Object.entries(summary)
            : [];

    if (!entries.length) {
        return (
            <Card title="AI Business Overview">

                <Empty
                    text="No summary data available."
                />

            </Card>
        );
    }

    return (
        <section>

            <h2
                style={{
                    marginBottom: "16px"
                }}
            >
                AI Business Overview
            </h2>

            <div style={gridStyle}>

                {entries.map(([key, value]) => (

                    <Card
                        key={key}
                        title={labelFor(key)}
                    >

                        <div
                            style={{
                                fontSize:
                                    value !== null &&
                                    typeof value === "object"
                                        ? "14px"
                                        : "24px",

                                fontWeight: 600,

                                overflowWrap: "anywhere"
                            }}
                        >

                            <DataValue value={value} />

                        </div>

                    </Card>

                ))}

            </div>

        </section>
    );
}

// ==========================================
// AI RECOMMENDATIONS
// ==========================================

function Recommendations({ items }) {

    const recommendations =
        Array.isArray(items)
            ? items
            : [];

    const colors = {
        critical: "#EF4444",
        high: "#EF4444",
        warning: "#F59E0B",
        medium: "#F59E0B",
        info: "#10B981",
        low: "#10B981"
    };

    const priorities = {
        critical: 0,
        high: 1,
        warning: 2,
        medium: 3,
        low: 4,
        info: 5
    };

    const sortedRecommendations =
        [...recommendations].sort((a, b) => {

            const aPriority = String(
                a?.priority ?? "info"
            ).toLowerCase();

            const bPriority = String(
                b?.priority ?? "info"
            ).toLowerCase();

            return (
                (priorities[aPriority] ?? 6) -
                (priorities[bPriority] ?? 6)
            );
        });

    return (
        <Card title="AI Recommendations">

            {!sortedRecommendations.length ? (

                <Empty
                    text="No recommendations available."
                />

            ) : (

                <div style={stackStyle}>

                    {sortedRecommendations.map(
                        (item, index) => {

                            const priority = String(
                                item?.priority ?? "info"
                            ).toLowerCase();

                            const color =
                                colors[priority] ??
                                "#10B981";

                            return (

                                <article
                                    key={index}
                                    style={{
                                        padding: "16px",

                                        borderLeft:
                                            `3px solid ${color}`,

                                        borderRadius: "8px",

                                        background:
                                            "rgba(128,128,128,0.04)"
                                    }}
                                >

                                    <small
                                        style={{
                                            color,

                                            textTransform:
                                                "uppercase",

                                            fontWeight: 600,

                                            letterSpacing:
                                                "0.5px"
                                        }}
                                    >
                                        {priority}
                                    </small>

                                    <h3
                                        style={{
                                            marginTop: "8px",
                                            marginBottom: "8px"
                                        }}
                                    >
                                        {item?.title ??
                                            "Recommendation"}
                                    </h3>

                                    <p
                                        style={{
                                            lineHeight: 1.7
                                        }}
                                    >
                                        {item?.message ??
                                            "No additional details."}
                                    </p>

                                </article>

                            );
                        }
                    )}

                </div>

            )}

        </Card>
    );
}

// ==========================================
// PRODUCT INTELLIGENCE
// ==========================================

function ProductInsights({ products }) {

    const [search, setSearch] = useState("");

    const items =
        Array.isArray(products)
            ? products
            : [];

    const query =
        search.trim().toLowerCase();

    const filtered = items.filter(item =>
        JSON.stringify(item)
            .toLowerCase()
            .includes(query)
    );

    return (
        <Card title="Product Intelligence">

            {items.length > 0 && (

                <div>

                    <input
                        type="search"
                        aria-label="Search product insights"
                        placeholder="Search product insights..."
                        value={search}

                        onChange={event =>
                            setSearch(event.target.value)
                        }

                        style={searchStyle}
                    />

                    <small
                        style={{
                            display: "block",
                            marginBottom: "16px",
                            opacity: 0.7
                        }}
                    >
                        Showing {filtered.length} of{" "}
                        {items.length} products
                    </small>

                </div>

            )}

            {!items.length ? (

                <Empty
                    text="No product insights available yet. Continue recording real inventory activity and sales."
                />

            ) : !filtered.length ? (

                <Empty
                    text="No matching products."
                />

            ) : (

                <div style={gridStyle}>

                    {filtered.map((item, index) => {

                        const name =
                            item?.name ??
                            item?.productName ??
                            item?.product?.name ??
                            `Product insight ${index + 1}`;

                        return (

                            <article
                                key={
                                    item?.productId ??
                                    item?.id ??
                                    index
                                }

                                style={{
                                    padding: "16px",

                                    borderRadius: "12px",

                                    border:
                                        "1px solid rgba(128,128,128,0.25)",

                                    overflow: "hidden"
                                }}
                            >

                                <h3
                                    style={{
                                        marginBottom: "16px",

                                        overflowWrap:
                                            "anywhere"
                                    }}
                                >
                                    {name}
                                </h3>

                                <DataValue value={item} />

                            </article>

                        );
                    })}

                </div>

            )}

        </Card>
    );
}

// ==========================================
// FORECASTING LIMITATIONS
// ==========================================

function Limitations({ limitations }) {

    const items =
        Array.isArray(limitations)
            ? limitations
            : [];

    return (
        <Card title="Forecasting Limitations">

            {!items.length ? (

                <Empty
                    text="No limitations reported by the engine."
                />

            ) : (

                <ul
                    style={{
                        paddingLeft: "20px",

                        lineHeight: 1.8
                    }}
                >

                    {items.map((item, index) => (

                        <li
                            key={index}

                            style={{
                                marginBottom: "8px"
                            }}
                        >

                            <DataValue value={item} />

                        </li>

                    ))}

                </ul>

            )}

            <div
                style={{
                    marginTop: "16px",

                    padding: "14px",

                    borderRadius: "8px",

                    background:
                        "rgba(245,158,11,0.07)",

                    border:
                        "1px solid rgba(245,158,11,0.25)"
                }}
            >

                <strong>
                    Important information
                </strong>

                <p
                    style={{
                        marginTop: "8px",
                        lineHeight: 1.7
                    }}
                >
                    Forecasts are estimates based on
                    recorded business activity, not
                    guaranteed future outcomes.
                    Monetary API values are shown
                    in paise.
                </p>

            </div>

        </Card>
    );
}

// ==========================================
// AI ENGINE INFORMATION
// ==========================================

function EngineInformation({
    insights,
    updatedAt
}) {

    const historyDays =
        insights?.historyDays;

    const forecastDays =
        insights?.forecastPeriodDays;

    return (
        <div style={gridStyle}>

            <Card title="Historical Period">

                <h2>
                    {historyDays != null
                        ? `${formatValue(historyDays)} days`
                        : "Not available"}
                </h2>

                <small style={{ opacity: 0.7 }}>
                    Historical analysis window
                </small>

            </Card>

            <Card title="Forecast Period">

                <h2>
                    {forecastDays != null
                        ? `${formatValue(forecastDays)} days`
                        : "Not available"}
                </h2>

                <small style={{ opacity: 0.7 }}>
                    Future demand analysis window
                </small>

            </Card>

            <Card title="AI Data Source">

                <h3
                    style={{
                        color: "#10B981"
                    }}
                >
                    ● Real Business Data
                </h3>

                <small style={{ opacity: 0.7 }}>

                    {updatedAt
                        ? `Updated ${updatedAt.toLocaleTimeString(
                            "en-IN"
                        )}`
                        : "Connected to AI Insights API"}

                </small>

            </Card>

        </div>
    );
}

// ==========================================
// MAIN AI INSIGHTS COMPONENT
// ==========================================

export function Insights() {

    const { data } = useStore();

    const shopId = data?.shop;

    const userId = data?.user?.id;

    const scopeKey =
        `${userId ?? ""}:${shopId ?? ""}`;

    const [request, setRequest] = useState({
        scope: null,
        status: "loading",
        insights: null,
        error: "",
        updatedAt: null
    });

    const [refreshKey, setRefreshKey] =
        useState(0);

    // ======================================
    // FETCH REAL AI INSIGHTS
    // ======================================

    useEffect(() => {

        let cancelled = false;

        if (!shopId) {

            setRequest({
                scope: scopeKey,
                status: "idle",
                insights: null,
                error: "",
                updatedAt: null
            });

            return;
        }

        async function loadInsights() {

            setRequest({
                scope: scopeKey,
                status: "loading",
                insights: null,
                error: "",
                updatedAt: null
            });

            try {

                const response = await api(
                    `/shops/${encodeURIComponent(shopId)}/ai/insights`
                );

                if (cancelled) {
                    return;
                }

                if (
                    !response ||
                    typeof response !== "object" ||
                    !("summary" in response)
                ) {
                    throw new Error(
                        "Unexpected AI response received."
                    );
                }

                setRequest({
                    scope: scopeKey,
                    status: "success",
                    insights: response,
                    error: "",
                    updatedAt: new Date()
                });

            } catch (error) {

                if (cancelled) {
                    return;
                }

                setRequest({
                    scope: scopeKey,
                    status: "error",
                    insights: null,

                    error:
                        error?.message ??
                        "Unable to load AI insights.",

                    updatedAt: null
                });

            }
        }

        loadInsights();

        return () => {
            cancelled = true;
        };

    }, [shopId, scopeKey, refreshKey]);

    // ======================================
    // SHOP-SPECIFIC DATA ISOLATION
    // ======================================

    const currentRequest =
        request.scope === scopeKey
            ? request
            : {
                status: "loading",
                insights: null,
                error: "",
                updatedAt: null
            };

    const currentInsights =
        currentRequest.insights;

    const loading =
        currentRequest.status === "loading";

    const error =
        currentRequest.error;

    const updatedAt =
        currentRequest.updatedAt;

    // ======================================
    // MANUAL REFRESH
    // ======================================

    function refresh() {

        if (!shopId) {
            return;
        }

        setRefreshKey(
            previous => previous + 1
        );
    }

    // ======================================
    // PAGE RENDER
    // ======================================

    return (

        <Page

            title="AI Intelligence"

            subtitle="Demand forecasting, inventory intelligence and actionable business recommendations."

            action={

                <button

                    type="button"

                    onClick={refresh}

                    disabled={
                        loading || !shopId
                    }

                    style={{
                        ...buttonStyle,

                        opacity:
                            loading || !shopId
                                ? 0.5
                                : 1,

                        cursor:
                            loading || !shopId
                                ? "not-allowed"
                                : "pointer"
                    }}
                >

                    {loading
                        ? "Analyzing..."
                        : "Refresh Insights"}

                </button>

            }

        >

            {!shopId ? (

                <Card title="Select a shop">

                    <Empty
                        text="Select a shop to access its AI intelligence."
                    />

                </Card>

            ) : loading ? (

                <Card title="Analyzing Business Data">

                    <div
                        role="status"
                        style={{
                            padding: "24px",
                            textAlign: "center"
                        }}
                    >

                        <h3
                            style={{
                                color: "#10B981"
                            }}
                        >
                            Analyzing your business...
                        </h3>

                        <p>
                            Loading inventory activity,
                            sales history and
                            AI recommendations.
                        </p>

                    </div>

                </Card>

            ) : error ? (

                <Card title="Unable to Load AI Insights">

                    <div role="alert">

                        <p
                            style={{
                                color: "#EF4444",

                                overflowWrap:
                                    "anywhere"
                            }}
                        >
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={refresh}
                            style={buttonStyle}
                        >
                            Try again
                        </button>

                    </div>

                </Card>

            ) : currentInsights ? (

                <div style={stackStyle}>

                    {/* AI ENGINE INFORMATION */}

                    <EngineInformation

                        insights={currentInsights}

                        updatedAt={updatedAt}

                    />

                    {/* AI BUSINESS OVERVIEW */}

                    <Summary

                        summary={
                            currentInsights.summary
                        }

                    />

                    {/* INTERACTIVE AI COPILOT */}

                    <AiCopilot

                        key={scopeKey}

                        insights={currentInsights}

                    />

                    {/* AI RECOMMENDATIONS */}

                    <Recommendations

                        items={
                            currentInsights.recommendations
                        }

                    />

                    {/* PRODUCT INTELLIGENCE */}

                    <ProductInsights

                        key={scopeKey}

                        products={
                            currentInsights.products
                        }

                    />

                    {/* FORECAST LIMITATIONS */}

                    <Limitations

                        limitations={
                            currentInsights.limitations
                        }

                    />

                </div>

            ) : (

                <Card title="AI Intelligence">

                    <Empty
                        text="No insights available."
                    />

                </Card>

            )}

        </Page>
    );
}

export default Insights;
