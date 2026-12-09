
import React, {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

// API configuration

const API_URL = (
    import.meta.env.VITE_API_URL || ""
).replace(/\/+$/, "");

const TOKEN_KEY = "smartstock.auth.token";
const USER_KEY = "smartstock.auth.user";
const THEME_KEY = "smartstock.theme.v2";

const SESSION_EVENT = "smartstock:session-ended";

const Context = createContext(null);

// Initial workspace

export const initial = {
    user: null,
    theme: "dark",
    shop: "",
    shops: [],
    products: [],
    sales: [],
    records: [],
    reminders: []
};

// Theme persistence

export function load() {
    return {
        ...initial,
        theme:
            localStorage.getItem(THEME_KEY) === "light"
                ? "light"
                : "dark"
    };
}

export function save(data) {
    localStorage.setItem(THEME_KEY, data.theme);
}

// JWT management

export function getToken() {
    return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
    if (typeof token !== "string" || !token) {
        throw new Error("Invalid authentication token");
    }

    sessionStorage.setItem(TOKEN_KEY, token);
}

export function removeToken() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);

    window.dispatchEvent(
        new Event(SESSION_EVENT)
    );
}

// Central API request

export async function api(path, options = {}) {
    if (!API_URL) {
        throw new Error("Backend URL is not configured");
    }

    const token = getToken();
    const headers = new Headers(options.headers);

    if (
        options.body &&
        !(options.body instanceof FormData)
    ) {
        headers.set("Content-Type", "application/json");
    }

    if (token) {
        headers.set(
            "Authorization",
            `Bearer ${token}`
        );
    }

    let response;

    try {
        response = await fetch(
            `${API_URL}/${path.replace(/^\/+/, "")}`,
            {
                ...options,
                headers
            }
        );
    } catch {
        throw new Error(
            "Unable to connect to SmartStock backend"
        );
    }

    if (response.status === 204) {
        return null;
    }

    const contentType =
        response.headers.get("content-type") || "";

    const result = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        if (
            response.status === 401 &&
            token &&
            token === getToken()
        ) {
            removeToken();
        }

        const error = new Error(
            result?.error ||
            result?.message ||
            `API request failed: ${response.status}`
        );

        error.status = response.status;
        error.details = result;

        throw error;
    }

    return result;
}

// HTTP methods

export const apiClient = {
    get(path) {
        return api(path);
    },

    post(path, data) {
        return api(path, {
            method: "POST",
            body: JSON.stringify(data)
        });
    },

    patch(path, data) {
        return api(path, {
            method: "PATCH",
            body: JSON.stringify(data)
        });
    },

    delete(path) {
        return api(path, {
            method: "DELETE"
        });
    }
};

// Store authenticated session

function storeSession(result) {
    if (!result?.user?.id || !result.token) {
        throw new Error("Invalid authentication response");
    }

    setToken(result.token);

    sessionStorage.setItem(
        USER_KEY,
        JSON.stringify(result.user)
    );

    return result;
}

// Authentication API

export const authService = {
    async register(values) {
        const result = await apiClient.post(
            "/auth/register",
            values
        );

        return storeSession(result);
    },

    async login(values) {
        const result = await apiClient.post(
            "/auth/login",
            values
        );

        return storeSession(result);
    },

    logout() {
        removeToken();
    },

    isAuthenticated() {
        return Boolean(getToken());
    }
};

// Shop management

export const shopService = {
    getAll() {
        return apiClient.get("/shops");
    },

    create(values) {
        return apiClient.post("/shops", values);
    }
};

// Shop-specific services

export function shopApi(shopId) {
    if (!shopId) {
        throw new Error("No shop selected");
    }

    const base = `/shops/${encodeURIComponent(shopId)}`;

    return {
        getProducts() {
            return apiClient.get(`${base}/products`);
        },

        createProduct(data) {
            return apiClient.post(
                `${base}/products`,
                data
            );
        },

        updateProduct(id, data) {
            return apiClient.patch(
                `${base}/products/${encodeURIComponent(id)}`,
                data
            );
        },

        deleteProduct(id) {
            return apiClient.delete(
                `${base}/products/${encodeURIComponent(id)}`
            );
        },

        adjustStock(data) {
            return apiClient.post(
                `${base}/stock/adjust`,
                data
            );
        },

        createPurchase(data) {
            return apiClient.post(
                `${base}/purchases`,
                data
            );
        },

        getSales() {
            return apiClient.get(`${base}/sales`);
        },

        createSale(data) {
            return apiClient.post(
                `${base}/sales`,
                data
            );
        },

        getMovements() {
            return apiClient.get(`${base}/movements`);
        },

        getDashboard() {
            return apiClient.get(`${base}/dashboard`);
        },

        getAlerts() {
            return apiClient.get(`${base}/alerts`);
        },

        getRecords(kind) {
            return apiClient.get(
                `${base}/records/${encodeURIComponent(kind)}`
            );
        },

        createRecord(kind, data) {
            return apiClient.post(
                `${base}/records/${encodeURIComponent(kind)}`,
                data
            );
        }
    };
}

// Global application context

export function StoreProvider({ children }) {
    const [data, setData] = useState(load);

    const [session, setSession] = useState("checking");

    const [error, setError] = useState("");

    function clearWorkspace() {
        setData(previous => ({
            ...initial,
            theme: previous.theme
        }));

        setSession("anonymous");
    }

    // Restore session after page refresh

    useEffect(() => {
        let active = true;

        function handleSessionEnd() {
            if (active) {
                clearWorkspace();
            }
        }

        window.addEventListener(
            SESSION_EVENT,
            handleSessionEnd
        );

        async function restoreSession() {
            try {
                const token = getToken();

                const user = JSON.parse(
                    sessionStorage.getItem(USER_KEY) ||
                    "null"
                );

                if (!token || !user?.id) {
                    if (active) {
                        removeToken();
                    }

                    return;
                }

                const shops = await shopService.getAll();

                if (!active || token !== getToken()) {
                    return;
                }

                if (!Array.isArray(shops)) {
                    throw new Error("Invalid shop response");
                }

                setData(previous => ({
                    ...initial,
                    theme: previous.theme,
                    user,
                    shops,
                    shop: shops[0]?.id || ""
                }));

                setSession("authenticated");

            } catch (err) {
                if (active) {
                    removeToken();
                    setError(err.message);
                }
            }
        }

        restoreSession();

        return () => {
            active = false;

            window.removeEventListener(
                SESSION_EVENT,
                handleSessionEnd
            );
        };
    }, []);

    // Dark and light themes

    useEffect(() => {
        save(data);

        document.documentElement.dataset.theme =
            data.theme;
    }, [data.theme]);

    // Automatic JWT expiration

    useEffect(() => {
        if (session !== "authenticated") {
            return;
        }

        const token = getToken();

        if (!token) {
            clearWorkspace();
            return;
        }

        let timer;

        try {
            let payload = token
                .split(".")[1]
                .replace(/-/g, "+")
                .replace(/_/g, "/");

            payload = payload.padEnd(
                Math.ceil(payload.length / 4) * 4,
                "="
            );

            const { exp } = JSON.parse(atob(payload));

            if (!Number.isFinite(exp)) {
                throw new Error("Invalid token expiry");
            }

            const remaining = exp * 1000 - Date.now();

            if (remaining <= 0) {
                removeToken();
            } else {
                timer = window.setTimeout(() => {
                    if (getToken() === token) {
                        removeToken();
                    }
                }, remaining);
            }

        } catch {
            removeToken();
        }

        return () => window.clearTimeout(timer);
    }, [session, data.user]);

    // REAL LOGIN AND REGISTRATION
    // Required by Public.jsx

    async function signIn(mode, values) {
        setError("");

        try {
            const result =
                mode === "register"
                    ? await authService.register(values)
                    : await authService.login(values);

            const shops = await shopService.getAll();

            if (!Array.isArray(shops)) {
                throw new Error("Invalid shop response");
            }

            if (getToken() !== result.token) {
                throw new Error("Authentication session ended");
            }

            setData(previous => ({
                ...initial,
                theme: previous.theme,
                user: result.user,
                shops,
                shop: shops[0]?.id || ""
            }));

            setSession("authenticated");

            return result.user;

        } catch (err) {
            removeToken();
            throw err;
        }
    }

    // Logout

    function signOut() {
        removeToken();

        setError("");

        clearWorkspace();
    }

    // Compatibility with existing frontend pages

    const products = data.products.filter(
        product => product.shop === data.shop
    );

    const sales = data.sales.filter(
        sale => sale.shop === data.shop
    );

    // IMPORTANT: signIn and signOut must be exposed

    return (
        <Context.Provider
            value={{
                data,
                setData,
                products,
                sales,
                error,
                session,
                signIn,
                signOut
            }}
        >
            {children}
        </Context.Provider>
    );
}

// React context hook

export function useStore() {
    const context = useContext(Context);

    if (!context) {
        throw new Error(
            "useStore must be used inside StoreProvider"
        );
    }

    return context;
}

// JSON export utility

export function download(
    data,
    name = "smartstock-backup.json"
) {
    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = name;

    link.click();

    URL.revokeObjectURL(url);
}
