
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Plus,
    AlertTriangle,
    Package,
    Clock,
    Bell
} from "lucide-react";

import { Link } from "react-router-dom";

import {
    Page,
    Card,
    Empty,
    Field,
    Status,
    Table
} from "../components.jsx";

import {
    shopApi,
    getToken,
    useStore
} from "../services.jsx";

// =============================================
// CALENDAR CONFIGURATION
// =============================================

const weekdays = [
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun"
];

const categories = [
    "General",
    "Customer payment",
    "Supplier payment",
    "Stock purchase",
    "Business meeting",
    "Maintenance",
    "Tax reminder",
    "Other"
];

const eventColors = {
    reminder: "#10B981",
    lowStock: "#F59E0B",
    outOfStock: "#EF4444",
    expiry: "#F59E0B",
    expired: "#EF4444"
};

const initialForm = {
    name: "",
    category: "General",
    date: "",
    notes: ""
};

// =============================================
// DATE UTILITIES
// =============================================

function dateKey(date = new Date()) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function storedDateKey(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toISOString().slice(0, 10);
}

function parseDate(value) {
    const [year, month, day] =
        value.split("-").map(Number);

    return new Date(year, month - 1, day);
}

function formatDate(value) {
    if (!value) return "—";

    return parseDate(value).toLocaleDateString(
        "en-IN",
        {
            day: "numeric",
            month: "short",
            year: "numeric"
        }
    );
}

function addDays(value, days) {
    const date = parseDate(value);

    date.setDate(date.getDate() + days);

    return dateKey(date);
}

// =============================================
// GENERATE MONTH GRID
// =============================================

function buildMonth(year, month) {
    const first = new Date(year, month, 1);

    const offset =
        (first.getDay() + 6) % 7;

    const daysInMonth =
        new Date(year, month + 1, 0).getDate();

    const cellCount =
        Math.ceil(
            (offset + daysInMonth) / 7
        ) * 7;

    return Array.from(
        { length: cellCount },
        (_, index) => {
            const date = new Date(
                year,
                month,
                index - offset + 1
            );

            return {
                key: dateKey(date),
                day: date.getDate(),
                currentMonth:
                    date.getMonth() === month
            };
        }
    );
}

// =============================================
// GENERATE AUTOMATIC INVENTORY EVENTS
// =============================================

function createInventoryEvents(products, today) {
    const events = [];

    for (const product of products) {

        // Out-of-stock alert

        if (product.quantity === 0) {
            events.push({
                id: `out:${product.id}`,
                productId: product.id,
                title: `${product.name} — Out of stock`,
                date: today,
                type: "outOfStock",
                status: "Out of stock",
                description: "Stock replenishment required.",
                automatic: true
            });
        }

        // Low-stock alert

        else if (
            product.quantity <= product.reorder
        ) {
            events.push({
                id: `low:${product.id}`,
                productId: product.id,
                title: `${product.name} — Low stock`,
                date: today,
                type: "lowStock",
                status: "Low stock",
                description:
                    `${product.quantity} units remaining. ` +
                    `Reorder level: ${product.reorder}.`,
                automatic: true
            });
        }

        // Product expiry

        const expiry = storedDateKey(
            product.expiry
        );

        if (expiry && product.quantity > 0) {
            const expired = expiry < today;

            events.push({
                id: `expiry:${product.id}`,
                productId: product.id,
                title: `${product.name} — ${expired
                    ? "Expired"
                    : "Expiry date"}`,
                date: expiry,
                type: expired
                    ? "expired"
                    : "expiry",
                status: expired
                    ? "Expired"
                    : "Expiry",
                description:
                    `${product.quantity} units in stock. ` +
                    `Expiry date: ${formatDate(expiry)}.`,
                automatic: true
            });
        }
    }

    return events;
}

// =============================================
// CONVERT DATABASE REMINDERS
// =============================================

function createReminderEvents(records, today) {
    return records
        .filter(record =>
            Boolean(
                storedDateKey(record.dueAt)
            )
        )
        .map(record => {
            const date = storedDateKey(
                record.dueAt
            );

            return {
                id: record.id,
                title: record.name,
                date,
                type: "reminder",
                category:
                    record.details?.category ||
                    "General",

                description:
                    record.details?.notes || "",

                status:
                    date < today
                        ? "Overdue"
                        : date === today
                            ? "Due today"
                            : "Scheduled",

                automatic: false
            };
        });
}

// =============================================
// LOAD REAL CALENDAR DATA
// =============================================

function useCalendarData(shopId) {
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const active = useRef(false);
    const sequence = useRef(0);

    const refresh = useCallback(async () => {
        const request = ++sequence.current;
        const token = getToken();

        setLoading(true);
        setError("");

        try {
            const client = shopApi(shopId);

            const [products, reminders] =
                await Promise.all([
                    client.getProducts(),
                    client.getRecords("reminder")
                ]);

            if (
                !Array.isArray(products) ||
                !Array.isArray(reminders)
            ) {
                throw new Error(
                    "Invalid calendar response."
                );
            }

            if (
                active.current &&
                request === sequence.current &&
                token === getToken()
            ) {
                setResult({
                    products,
                    reminders
                });

                return true;
            }

        } catch (err) {
            if (
                active.current &&
                request === sequence.current
            ) {
                setResult(null);
                setError(err.message);
            }

        } finally {
            if (
                active.current &&
                request === sequence.current
            ) {
                setLoading(false);
            }
        }

        return false;
    }, [shopId]);

    useEffect(() => {
        active.current = true;

        refresh();

        return () => {
            active.current = false;
            sequence.current += 1;
        };
    }, [refresh]);

    return {
        result,
        loading,
        error,
        refresh
    };
}

// =============================================
// CALENDAR METRIC CARD
// =============================================

function CalendarMetric({
    title,
    value,
    icon: Icon
}) {
    return (
        <Card title={title}>
            <div className="line">
                <Icon size={24} />
                <h2>{value}</h2>
            </div>
        </Card>
    );
}

// =============================================
// EVENT LIST COMPONENT
// =============================================

function EventList({
    events,
    emptyText
}) {
    if (!events.length) {
        return <Empty text={emptyText} />;
    }

    return (
        <Table
            headers={[
                "Event",
                "Date",
                "Category",
                "Status",
                "Action"
            ]}
        >
            {events.map(event => (
                <tr key={event.id}>

                    <td>
                        <strong>
                            {event.title}
                        </strong>

                        {event.description && (
                            <p>
                                {event.description}
                            </p>
                        )}
                    </td>

                    <td>
                        {formatDate(event.date)}
                    </td>

                    <td>
                        {
                            event.automatic
                                ? "Automatic inventory alert"
                                : event.category
                        }
                    </td>

                    <td>
                        <Status value={event.status} />
                    </td>

                    <td>
                        {event.automatic ? (
                            <Link
                                to={
                                    event.type === "expiry" ||
                                    event.type === "expired"
                                        ? "/app/inventory"
                                        : "/app/purchases"
                                }
                                className="button"
                            >
                                {
                                    event.type === "expiry" ||
                                    event.type === "expired"
                                        ? "View stock"
                                        : "Replenish"
                                }
                            </Link>
                        ) : (
                            <small>Manual reminder</small>
                        )}
                    </td>

                </tr>
            ))}
        </Table>
    );
}

// =============================================
// INTERACTIVE MONTH CALENDAR
// =============================================

function MonthCalendar({
    month,
    setMonth,
    selected,
    setSelected,
    events,
    today
}) {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();

    const cells = buildMonth(
        year,
        monthIndex
    );

    const eventsByDate = new Map();

    for (const event of events) {
        const existing =
            eventsByDate.get(event.date) || [];

        eventsByDate.set(
            event.date,
            [...existing, event]
        );
    }

    function moveMonth(direction) {
        setMonth(
            previous =>
                new Date(
                    previous.getFullYear(),
                    previous.getMonth() + direction,
                    1
                )
        );
    }

    function goToday() {
        const now = new Date();

        setMonth(
            new Date(
                now.getFullYear(),
                now.getMonth(),
                1
            )
        );

        setSelected(dateKey(now));
    }

    return (
        <Card title="Business calendar">

            {/* Month navigation */}

            <div className="toolbar">

                <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => moveMonth(-1)}
                >
                    <ChevronLeft size={20} />
                </button>

                <h3>
                    {month.toLocaleDateString(
                        "en-IN",
                        {
                            month: "long",
                            year: "numeric"
                        }
                    )}
                </h3>

                <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => moveMonth(1)}
                >
                    <ChevronRight size={20} />
                </button>

                <button
                    type="button"
                    onClick={goToday}
                >
                    Today
                </button>

            </div>

            {/* Calendar grid */}

            <div style={{
                display: "grid",
                gridTemplateColumns:
                    "repeat(7, minmax(0, 1fr))",
                gap: 5
            }}>

                {weekdays.map(day => (
                    <div
                        key={day}
                        style={{
                            textAlign: "center",
                            padding: "8px 0",
                            opacity: 0.65,
                            fontSize: 12
                        }}
                    >
                        {day}
                    </div>
                ))}

                {cells.map(cell => {
                    const dayEvents =
                        eventsByDate.get(cell.key) || [];

                    const isToday =
                        cell.key === today;

                    const isSelected =
                        cell.key === selected;

                    return (
                        <button
                            key={cell.key}
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={
                                `${formatDate(cell.key)}, ` +
                                `${dayEvents.length} events`
                            }
                            onClick={() =>
                                setSelected(cell.key)
                            }
                            style={{
                                minHeight: 72,
                                minWidth: 0,
                                padding: 6,
                                borderRadius: 8,
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "flex-start",
                                gap: 5,
                                color: "inherit",
                                background: isSelected
                                    ? "rgba(16,185,129,0.17)"
                                    : "rgba(127,127,127,0.045)",
                                border: isSelected || isToday
                                    ? "1px solid #10B981"
                                    : "1px solid rgba(127,127,127,0.15)",
                                opacity: cell.currentMonth
                                    ? 1
                                    : 0.4
                            }}
                        >
                            <strong>
                                {cell.day}
                            </strong>

                            {dayEvents.length > 0 && (
                                <>
                                    <div style={{
                                        display: "flex",
                                        flexWrap: "wrap",
                                        justifyContent: "center",
                                        gap: 3
                                    }}>
                                        {dayEvents
                                            .slice(0, 3)
                                            .map(event => (
                                                <span
                                                    key={event.id}
                                                    style={{
                                                        width: 6,
                                                        height: 6,
                                                        borderRadius: "50%",
                                                        background:
                                                            eventColors[
                                                                event.type
                                                            ]
                                                    }}
                                                />
                                            ))}
                                    </div>

                                    <small style={{
                                        fontSize: 10
                                    }}>
                                        {dayEvents.length}
                                    </small>
                                </>
                            )}

                        </button>
                    );
                })}

            </div>

            {/* Event legend */}

            <div
                className="toolbar"
                style={{
                    marginTop: 14,
                    flexWrap: "wrap"
                }}
            >
                {[
                    ["reminder", "Reminder"],
                    ["lowStock", "Low stock / Expiry"],
                    ["outOfStock", "Out of stock / Expired"]
                ].map(([type, label]) => (
                    <span
                        key={type}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6
                        }}
                    >
                        <span style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background:
                                eventColors[type]
                        }} />

                        <small>{label}</small>
                    </span>
                ))}
            </div>

        </Card>
    );
}

// =============================================
// SMART CALENDAR WORKSPACE
// =============================================

function CalendarWorkspace() {
    const { data } = useStore();

    const shopId = data.shop;

    const today = dateKey();

    const state = useCalendarData(shopId);

    const [month, setMonth] = useState(
        () => new Date(
            new Date().getFullYear(),
            new Date().getMonth(),
            1
        )
    );

    const [selected, setSelected] =
        useState(today);

    const [form, setForm] = useState({
        ...initialForm,
        date: today
    });

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const locked = useRef(false);
    const active = useRef(false);

    useEffect(() => {
        active.current = true;

        return () => {
            active.current = false;
        };
    }, []);

    const ready =
        !state.loading &&
        Boolean(state.result);

    const products =
        state.result?.products || [];

    const reminders =
        state.result?.reminders || [];

    // Automatic and manual events

    const events = useMemo(() => {
        return [
            ...createInventoryEvents(
                products,
                today
            ),

            ...createReminderEvents(
                reminders,
                today
            )

        ].sort(
            (a, b) =>
                a.date.localeCompare(b.date) ||
                a.title.localeCompare(b.title)
        );
    }, [products, reminders, today]);

    const selectedEvents = events.filter(
        event => event.date === selected
    );

    const todayEvents = events.filter(
        event => event.date === today
    );

    const overdue = events.filter(
        event =>
            event.date < today &&
            (
                event.type === "reminder" ||
                event.type === "expired"
            )
    );

    const stockAlerts = events.filter(
        event =>
            event.type === "lowStock" ||
            event.type === "outOfStock"
    );

    const upcoming = events.filter(
        event =>
            event.date >= today &&
            event.date <= addDays(today, 30) &&
            (
                event.type === "reminder" ||
                event.type === "expiry"
            )
    );

    const disabled =
        busy ||
        state.loading ||
        !ready;

    // =========================================
    // UPDATE FORM
    // =========================================

    function updateField(key, value) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));
    }

    function selectDate(value) {
        setSelected(value);

        updateField("date", value);
    }

    // =========================================
    // CREATE DATABASE REMINDER
    // =========================================

    async function createReminder(event) {
        event.preventDefault();

        if (
            locked.current ||
            disabled
        ) {
            return;
        }

        const name = form.name.trim();

        setError("");
        setSuccess("");

        if (!name || name.length > 200) {
            setError(
                "Enter a valid reminder title."
            );

            return;
        }

        if (
            !form.date ||
            !/^\d{4}-\d{2}-\d{2}$/.test(form.date)
        ) {
            setError(
                "Select a valid reminder date."
            );

            return;
        }

        if (form.date < today) {
            setError(
                "Select today or a future date."
            );

            return;
        }

        if (
            !categories.includes(form.category)
        ) {
            setError(
                "Select a valid reminder category."
            );

            return;
        }

        locked.current = true;

        setBusy(true);

        const token = getToken();

        try {
            const result = await shopApi(
                shopId
            ).createRecord("reminder", {

                name,

                dueAt:
                    `${form.date}T00:00:00.000Z`,

                details: {
                    category: form.category,
                    notes: form.notes.trim()
                }
            });

            if (
                !active.current ||
                token !== getToken()
            ) {
                return;
            }

            if (!result?.id) {
                throw new Error(
                    "Reminder confirmation could not be verified."
                );
            }

            const savedDate = form.date;

            setSelected(savedDate);

            const date = parseDate(savedDate);

            setMonth(
                new Date(
                    date.getFullYear(),
                    date.getMonth(),
                    1
                )
            );

            setForm({
                ...initialForm,
                date: savedDate
            });

            setSuccess(
                "Reminder saved successfully."
            );

            await state.refresh();

        } catch (err) {
            if (active.current) {
                setError(
                    `${err.message}. Refresh your reminders before retrying.`
                );
            }

        } finally {
            locked.current = false;

            if (active.current) {
                setBusy(false);
            }
        }
    }

    // =========================================
    // SMART CALENDAR USER INTERFACE
    // =========================================

    return (
        <Page
            title="Smart Calendar"
            subtitle="Manage scheduled business events, stock alerts and product expiry dates."
            action={
                <button
                    type="button"
                    disabled={
                        state.loading ||
                        busy
                    }
                    onClick={state.refresh}
                >
                    <RefreshCw size={16} />

                    {" "}Refresh calendar
                </button>
            }
        >
            {(state.error || error) && (
                <p role="alert">
                    {error || state.error}
                </p>
            )}

            {success && (
                <p role="status">
                    {success}
                </p>
            )}

            {state.loading && (
                <p role="status">
                    Loading calendar records...
                </p>
            )}

            {/* Calendar overview */}

            <div className="grid two">

                <CalendarMetric
                    title="Today's events"
                    value={
                        ready
                            ? todayEvents.length
                            : "—"
                    }
                    icon={CalendarDays}
                />

                <CalendarMetric
                    title="Stock alerts"
                    value={
                        ready
                            ? stockAlerts.length
                            : "—"
                    }
                    icon={Package}
                />

                <CalendarMetric
                    title="Upcoming events"
                    value={
                        ready
                            ? upcoming.length
                            : "—"
                    }
                    icon={Clock}
                />

                <CalendarMetric
                    title="Past-due events"
                    value={
                        ready
                            ? overdue.length
                            : "—"
                    }
                    icon={AlertTriangle}
                />

            </div>

            {/* Calendar and reminder form */}

            <div className="grid two">

                <MonthCalendar
                    month={month}
                    setMonth={setMonth}
                    selected={selected}
                    setSelected={selectDate}
                    events={ready ? events : []}
                    today={today}
                />

                <Card title="Schedule a reminder">

                    <Bell size={24} />

                    <p>
                        Create reminders for important
                        business activities.
                    </p>

                    <form
                        className="form-grid"
                        onSubmit={createReminder}
                    >
                        <Field
                            label="Reminder title"
                            placeholder="Enter reminder title"
                            required
                            maxLength={200}
                            disabled={disabled}
                            value={form.name}
                            onChange={event =>
                                updateField(
                                    "name",
                                    event.target.value
                                )
                            }
                        />

                        <label>
                            Category

                            <select
                                disabled={disabled}
                                value={form.category}
                                onChange={event =>
                                    updateField(
                                        "category",
                                        event.target.value
                                    )
                                }
                            >
                                {categories.map(category => (
                                    <option
                                        key={category}
                                        value={category}
                                    >
                                        {category}
                                    </option>
                                ))}
                            </select>

                        </label>

                        <Field
                            label="Reminder date"
                            type="date"
                            min={today}
                            required
                            disabled={disabled}
                            value={form.date}
                            onChange={event =>
                                updateField(
                                    "date",
                                    event.target.value
                                )
                            }
                        />

                        <Field
                            label="Additional notes"
                            placeholder="Optional details"
                            maxLength={1000}
                            disabled={disabled}
                            value={form.notes}
                            onChange={event =>
                                updateField(
                                    "notes",
                                    event.target.value
                                )
                            }
                        />

                        <button
                            type="submit"
                            disabled={disabled}
                        >
                            <Plus size={18} />

                            {" "}

                            {busy
                                ? "Saving..."
                                : "Create reminder"}
                        </button>

                    </form>

                    <p className="local-note">
                        Scheduled reminders are saved
                        in PostgreSQL. Push delivery
                        will be integrated separately.
                    </p>

                </Card>

            </div>

            {/* Selected date events */}

            <Card title={
                `Events for ${formatDate(selected)}`
            }>
                {ready && (
                    <EventList
                        events={selectedEvents}
                        emptyText="No events scheduled for this date."
                    />
                )}
            </Card>

            {/* Active stock alerts */}

            <Card title="Automatic stock reminders">
                {ready && (
                    <EventList
                        events={stockAlerts}
                        emptyText="No low-stock or out-of-stock alerts."
                    />
                )}

                <p className="local-note">
                    Stock alerts are generated automatically
                    from your current inventory quantities.
                    Replenished products disappear from
                    this list after refreshing.
                </p>
            </Card>

            {/* Upcoming events */}

            <Card title="Upcoming events — next 30 days">
                {ready && (
                    <EventList
                        events={upcoming}
                        emptyText="No upcoming reminders or product expiries."
                    />
                )}
            </Card>

            {/* Past-due reminders and expiry */}

            <Card title="Past-due reminders and expired stock">
                {ready && (
                    <EventList
                        events={overdue}
                        emptyText="No past-due events found."
                    />
                )}

                <p className="local-note">
                    Reminder completion tracking will
                    require an additional update endpoint.
                </p>
            </Card>

        </Page>
    );
}

// =============================================
// CALENDAR PAGE EXPORT
// =============================================

export function Calendar() {
    const { data } = useStore();

    if (!data.shop) {
        return (
            <Page title="Smart Calendar">
                <Empty
                    text="Select a shop first."
                />
            </Page>
        );
    }

    return (
        <CalendarWorkspace
            key={`${data.user?.id}:${data.shop}`}
        />
    );
}

export default Calendar;
