
import React, {
    Suspense,
    lazy,
    useState,
    useRef
} from "react";

import {
    Link,
    useNavigate
} from "react-router-dom";

import {
    Eye,
    EyeOff,
    ArrowRight,
    ShieldCheck,
    Boxes
} from "lucide-react";

import { Field } from "../components.jsx";
import { useStore } from "../services.jsx";

// =========================================
// LAZY LOADED 3D SCENE
// =========================================

const Hero = lazy(() =>
    import("../Scene3D.jsx").then(module => ({
        default: module.Hero
    }))
);

// =========================================
// LANDING PAGE FEATURES
// =========================================

const features = [
    {
        title: "Inventory intelligence",
        description:
            "Monitor stock levels and identify products requiring replenishment."
    },
    {
        title: "Universal billing",
        description:
            "Manage sales, generate invoices and record payments."
    },
    {
        title: "Smart Calendar",
        description:
            "Stay informed about stock shortages, expiry dates and reminders."
    },
    {
        title: "Multi-shop workspace",
        description:
            "Manage multiple stores from one connected account."
    },
    {
        title: "Business insights",
        description:
            "Understand your business using actual inventory records."
    },
    {
        title: "Sales analytics",
        description:
            "Track recorded sales and monitor business performance."
    }
];

// =========================================
// PUBLIC LANDING PAGE
// =========================================

export function Landing() {
    return (
        <div className="landing">

            {/* Navigation */}

            <div className="landing-nav">
                <strong>smartstock.</strong>

                <Link
                    className="button"
                    to="/login"
                >
                    Open workspace
                </Link>
            </div>

            {/* Interactive hero section */}

            <div className="hero">
                <div>
                    <small>
                        THE RETAIL OPERATING SYSTEM
                    </small>

                    <h1>
                        Your store.
                        <br />

                        Your control.
                        <br />

                        <em>Your growth.</em>
                    </h1>

                    <p>
                        Inventory, billing and proactive
                        stock reminders in one workspace.
                    </p>

                    <Link
                        className="button"
                        to="/login"
                    >
                        Start your workspace
                        {" "}→
                    </Link>
                </div>

                <Suspense
                    fallback={
                        <div role="status">
                            Loading visualization...
                        </div>
                    }
                >
                    <Hero />
                </Suspense>
            </div>

            {/* Product features */}

            <div className="grid three">
                {features.map(feature => (
                    <section
                        className="card"
                        key={feature.title}
                    >
                        <h2>{feature.title}</h2>

                        <p>{feature.description}</p>
                    </section>
                ))}
            </div>
        </div>
    );
}

// =========================================
// AUTHENTICATION INITIAL STATE
// =========================================

const initialForm = {
    name: "",
    email: "",
    password: "",
    confirmPassword: ""
};

// =========================================
// AUTHENTICATION PAGE
// =========================================

export function Auth() {
    const { signIn } = useStore();

    const navigate = useNavigate();

    const [mode, setMode] = useState("login");

    const [form, setForm] = useState({
        ...initialForm
    });

    const [showPassword, setShowPassword] =
        useState(false);

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState("");

    const locked = useRef(false);

    const registering = mode === "register";

    // =====================================
    // UPDATE FORM VALUES
    // =====================================

    function updateField(key, value) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));

        setError("");
    }

    // =====================================
    // SWITCH LOGIN / REGISTRATION
    // =====================================

    function switchMode() {
        if (loading) {
            return;
        }

        setMode(previous =>
            previous === "login"
                ? "register"
                : "login"
        );

        setForm(previous => ({
            ...initialForm,
            email: previous.email
        }));

        setError("");
        setShowPassword(false);
    }

    // =====================================
    // FORM VALIDATION
    // =====================================

    function validateForm() {
        if (
            registering &&
            !form.name.trim()
        ) {
            return "Please enter your full name.";
        }

        if (
            registering &&
            form.name.trim().length > 100
        ) {
            return "Name cannot exceed 100 characters.";
        }

        const emailPattern =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (
            !emailPattern.test(
                form.email.trim()
            )
        ) {
            return "Please enter a valid email address.";
        }

        if (form.password.length < 8) {
            return "Password must contain at least 8 characters.";
        }

        if (
            new TextEncoder().encode(
                form.password
            ).length > 72
        ) {
            return "Password cannot exceed 72 bytes.";
        }

        if (
            registering &&
            form.password !== form.confirmPassword
        ) {
            return "Passwords do not match.";
        }

        return "";
    }

    // =====================================
    // REAL BACKEND AUTHENTICATION
    // =====================================

    async function handleSubmit(event) {
        event.preventDefault();

        if (locked.current) {
            return;
        }

        setError("");

        const validationError = validateForm();

        if (validationError) {
            setError(validationError);
            return;
        }

        locked.current = true;

        setLoading(true);

        try {
            const payload = {
                email: form.email
                    .trim()
                    .toLowerCase(),

                password: form.password
            };

            if (registering) {
                payload.name = form.name.trim();
            }

            // Actual JWT authentication

            await signIn(mode, payload);

            // App.jsx handles shop onboarding
            // when no active shop exists.

            navigate("/app/dashboard", {
                replace: true
            });

        } catch (err) {
            if (err.status === 409) {
                setError(
                    "An account with this email already exists. Please sign in."
                );
            } else if (err.status === 401) {
                setError(
                    "Invalid email address or password."
                );
            } else if (err.status === 429) {
                setError(
                    "Too many attempts. Please try again later."
                );
            } else {
                setError(
                    err.message ||
                    "Authentication failed. Please try again."
                );
            }
        } finally {
            locked.current = false;
            setLoading(false);
        }
    }

    // =====================================
    // SPLIT-SCREEN AUTHENTICATION UI
    // =====================================

    return (
        <div className="auth">

            {/* Branding section */}

            <section>
                <div className="line">
                    <Boxes size={28} />

                    <small>SMARTSTOCK</small>
                </div>

                <h1>
                    Make retail
                    <br />

                    <em>simpler.</em>
                </h1>

                <p>
                    One intelligent workspace for
                    inventory, billing and business
                    management.
                </p>

                <div className="line">
                    <ShieldCheck size={20} />

                    <span>
                        Protected account access
                    </span>
                </div>
            </section>

            {/* Authentication form */}

            <form
                className="card"
                onSubmit={handleSubmit}
            >
                <small>
                    {registering
                        ? "GET STARTED"
                        : "WELCOME BACK"}
                </small>

                <h2>
                    {registering
                        ? "Create your account"
                        : "Sign in to SmartStock"}
                </h2>

                <p>
                    {registering
                        ? "Create an account to manage your business."
                        : "Access your business workspace."}
                </p>

                {/* Registration name */}

                {registering && (
                    <Field
                        label="Full name"
                        type="text"
                        autoComplete="name"
                        placeholder="Enter your full name"
                        required
                        maxLength={100}
                        disabled={loading}
                        value={form.name}
                        onChange={event =>
                            updateField(
                                "name",
                                event.target.value
                            )
                        }
                    />
                )}

                {/* Email address */}

                <Field
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    maxLength={254}
                    disabled={loading}
                    value={form.email}
                    onChange={event =>
                        updateField(
                            "email",
                            event.target.value
                        )
                    }
                />

                {/* Password */}

                <Field
                    label="Password"
                    type={
                        showPassword
                            ? "text"
                            : "password"
                    }
                    autoComplete={
                        registering
                            ? "new-password"
                            : "current-password"
                    }
                    placeholder="Enter your password"
                    required
                    minLength={8}
                    maxLength={72}
                    disabled={loading}
                    value={form.password}
                    onChange={event =>
                        updateField(
                            "password",
                            event.target.value
                        )
                    }
                />

                {/* Password visibility */}

                <button
                    type="button"
                    disabled={loading}
                    aria-pressed={showPassword}
                    onClick={() =>
                        setShowPassword(
                            previous => !previous
                        )
                    }
                >
                    {showPassword
                        ? <EyeOff size={16} />
                        : <Eye size={16} />}

                    {" "}

                    {showPassword
                        ? "Hide password"
                        : "Show password"}
                </button>

                {/* Confirm password */}

                {registering && (
                    <Field
                        label="Confirm password"
                        type={
                            showPassword
                                ? "text"
                                : "password"
                        }
                        autoComplete="new-password"
                        placeholder="Confirm your password"
                        required
                        minLength={8}
                        maxLength={72}
                        disabled={loading}
                        value={form.confirmPassword}
                        onChange={event =>
                            updateField(
                                "confirmPassword",
                                event.target.value
                            )
                        }
                    />
                )}

                {/* Error feedback */}

                {error && (
                    <p
                        role="alert"
                        style={{
                            color: "#EF4444"
                        }}
                    >
                        {error}
                    </p>
                )}

                {/* Submit button */}

                <button
                    type="submit"
                    disabled={loading}
                >
                    {loading
                        ? registering
                            ? "Creating account..."
                            : "Signing in..."
                        : registering
                            ? "Create account"
                            : "Sign in"}

                    {!loading && (
                        <ArrowRight size={18} />
                    )}
                </button>

                {/* Authentication mode switch */}

                <p>
                    {registering
                        ? "Already have an account?"
                        : "New to SmartStock?"}
                </p>

                <button
                    type="button"
                    disabled={loading}
                    onClick={switchMode}
                >
                    {registering
                        ? "Sign in instead"
                        : "Create an account"}
                </button>

                <Link to="/">
                    ← Back to home
                </Link>
            </form>
        </div>
    );
}
