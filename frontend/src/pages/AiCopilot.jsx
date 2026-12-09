
import { useState } from "react";
import { Card } from "../components.jsx";

const questions = [
    {
        id: "today",
        text: "What should I do today?"
    },
    {
        id: "products",
        text: "Which products need attention?"
    },
    {
        id: "forecast",
        text: "What is my demand forecast?"
    },
    {
        id: "reliability",
        text: "How reliable are my predictions?"
    },
    {
        id: "recommendations",
        text: "Show business recommendations"
    },
    {
        id: "overview",
        text: "Show my business overview"
    }
];

function labelFor(key) {
    return String(key)
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]/g, " ")
        .replace(/^./, char => char.toUpperCase());
}

function formatValue(value) {
    if (value === null || value === undefined) {
        return "Not available";
    }

    if (typeof value === "number") {
        return value.toLocaleString("en-IN", {
            maximumFractionDigits: 3
        });
    }

    if (typeof value === "boolean") {
        return value ? "Yes" : "No";
    }

    if (Array.isArray(value)) {
        return value.map(formatValue).join(", ");
    }

    if (typeof value === "object") {
        return Object.entries(value)
            .map(([key, item]) =>
                `${labelFor(key)}: ${formatValue(item)}`
            )
            .join("; ");
    }

    return String(value);
}

function createAnswer(question, insights) {

    if (!insights) {
        return [
            "Business insights are not available yet."
        ];
    }

    const products = Array.isArray(insights.products)
        ? insights.products
        : [];

    const recommendations =
        Array.isArray(insights.recommendations)
            ? insights.recommendations
            : [];

    const limitations =
        Array.isArray(insights.limitations)
            ? insights.limitations
            : [];

    const recommendationLines = recommendations.map(
        item =>
            `${item.title ?? "Recommendation"}: ${
                item.message ?? "No details available."
            }`
    );

    switch (question) {

        case "today": {
            if (!recommendations.length) {
                return [
                    "No specific actions have been recommended.",
                    "Continue recording real sales and inventory activity."
                ];
            }

            const priorities = {
                critical: 0,
                high: 1,
                warning: 2,
                medium: 3,
                low: 4,
                info: 5
            };

            const sorted = [...recommendations].sort(
                (a, b) =>
                    (priorities[a.priority] ?? 6) -
                    (priorities[b.priority] ?? 6)
            );

            return sorted.slice(0, 5).map(
                item =>
                    `${item.title ?? "Action"}: ${
                        item.message ?? ""
                    }`
            );
        }

        case "products": {
            const alerts = recommendations.filter(
                item =>
                    /stock|reorder|inventory|product|expiry/i
                        .test(
                            `${item.title} ${item.message}`
                        )
            );

            if (!alerts.length) {
                return [
                    "No product-specific action was identified in the current recommendations.",
                    "Check Product Intelligence for individual product metrics."
                ];
            }

            return alerts.map(
                item => `${item.title}: ${item.message}`
            );
        }

        case "forecast": {
            const period =
                insights.forecastPeriodDays;

            const result = [
                `Forecast period: ${
                    period ?? "Not available"
                }${period != null ? " days" : ""}.`
            ];

            if (!products.length) {
                return [
                    ...result,
                    "No product forecast data is currently available.",
                    "Continue recording genuine sales and inventory movements."
                ];
            }

            const forecastLines = products
                .slice(0, 10)
                .map((product, index) => {
                    const name =
                        product.name ??
                        product.productName ??
                        product.product?.name ??
                        `Product ${index + 1}`;

                    const fields = Object.entries(product)
                        .filter(([key]) =>
                            /forecast|prediction|demand/i
                                .test(key)
                        );

                    if (!fields.length) {
                        return null;
                    }

                    return `${name}: ${fields.map(
                        ([key, value]) =>
                            `${labelFor(key)}: ${
                                formatValue(value)
                            }`
                    ).join(" | ")}`;
                })
                .filter(Boolean);

            if (!forecastLines.length) {
                return [
                    ...result,
                    "No recognized forecast fields are available in the current product results."
                ];
            }

            return [
                ...result,
                ...forecastLines,
                ...(products.length > 10
                    ? ["Open Product Intelligence for the full product list."]
                    : []),
                "Forecasts are estimates, not guaranteed outcomes."
            ];
        }

        case "reliability":
            return [
                `Historical period: ${
                    insights.historyDays ?? "Not available"
                } days.`,
                ...limitations.map(formatValue),
                "Forecast accuracy depends on the quality and quantity of recorded business data.",
                "These limitations do not establish measured forecast accuracy."
            ];

        case "recommendations":
            return recommendationLines.length
                ? recommendationLines
                : [
                    "No recommendations are available."
                ];

        case "overview": {
            const summary =
                insights.summary &&
                typeof insights.summary === "object"
                    ? Object.entries(insights.summary)
                    : [];

            return [
                `Product insight records: ${products.length}`,
                `Recommendations: ${recommendations.length}`,
                ...summary.map(
                    ([key, value]) =>
                        `${labelFor(key)}: ${
                            formatValue(value)
                        }`
                )
            ];
        }

        default:
            return [
                "Select a supported business question."
            ];
    }
}

export function AiCopilot({ insights }) {

    const [messages, setMessages] = useState([]);

    function askQuestion(question) {

        const answer = createAnswer(
            question.id,
            insights
        );

        setMessages(previous => [
            ...previous,
            {
                question: question.text,
                answer
            }
        ]);
    }

    return (
        <Card title="SmartStock AI Copilot">

            <div
                style={{
                    display: "grid",
                    gap: "18px"
                }}
            >

                <div
                    style={{
                        padding: "16px",
                        borderRadius: "12px",
                        background: "rgba(16,185,129,0.08)",
                        border:
                            "1px solid rgba(16,185,129,0.25)"
                    }}
                >
                    <strong style={{ color: "#10B981" }}>
                        ● Business Intelligence
                    </strong>

                    <h3>
                        How can I help your business?
                    </h3>

                    <p>
                        Explore your current inventory,
                        sales insights and business
                        recommendations using real data.
                    </p>
                </div>

                <div
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "8px"
                    }}
                >
                    {questions.map(question => (
                        <button
                            type="button"
                            key={question.id}
                            onClick={() =>
                                askQuestion(question)
                            }
                            disabled={!insights}
                            style={{
                                padding: "10px 14px",
                                borderRadius: "20px",
                                border:
                                    "1px solid rgba(16,185,129,0.4)",
                                background: "transparent",
                                color: "inherit",
                                cursor: insights
                                    ? "pointer"
                                    : "not-allowed"
                            }}
                        >
                            {question.text}
                        </button>
                    ))}
                </div>

                <div
                    aria-live="polite"
                    style={{
                        display: "grid",
                        gap: "18px",
                        maxHeight: "480px",
                        overflowY: "auto"
                    }}
                >

                    {!messages.length && (
                        <p style={{ opacity: 0.65 }}>
                            Select a question to begin.
                        </p>
                    )}

                    {messages.map((message, index) => (
                        <div
                            key={index}
                            style={{
                                display: "grid",
                                gap: "10px"
                            }}
                        >

                            <div
                                style={{
                                    justifySelf: "end",
                                    padding: "12px 16px",
                                    borderRadius: "14px",
                                    background:
                                        "rgba(16,185,129,0.13)",
                                    maxWidth: "85%",
                                    overflowWrap: "anywhere"
                                }}
                            >
                                {message.question}
                            </div>

                            <div
                                style={{
                                    padding: "16px",
                                    borderRadius: "14px",
                                    border:
                                        "1px solid rgba(128,128,128,0.25)",
                                    lineHeight: 1.7,
                                    overflowWrap: "anywhere"
                                }}
                            >
                                <strong
                                    style={{
                                        color: "#10B981"
                                    }}
                                >
                                    SmartStock Copilot
                                </strong>

                                {message.answer.map(
                                    (line, answerIndex) => (
                                        <p key={answerIndex}>
                                            {line}
                                        </p>
                                    )
                                )}
                            </div>

                        </div>
                    ))}
                </div>

                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "12px"
                    }}
                >

                    <small style={{ opacity: 0.65 }}>
                        Based on current shop data.
                        Monetary API values are in paise.
                    </small>

                    {messages.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setMessages([])}
                            style={{
                                background: "transparent",
                                color: "inherit",
                                border:
                                    "1px solid currentColor",
                                borderRadius: "8px",
                                padding: "8px 12px",
                                cursor: "pointer"
                            }}
                        >
                            Clear conversation
                        </button>
                    )}

                </div>

            </div>

        </Card>
    );
}

export default AiCopilot;
