
import { useState } from "react";
import { Cloud, Mail, Lock, User, ArrowRight } from "lucide-react";
import { loginUser, registerUser, getCurrentUser } from "./api";

export default function Auth({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      let authenticatedUser;

      if (isRegister) {
        const result = await registerUser({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        });

        authenticatedUser =
          result?.user || result;

      } else {
        await loginUser({
          email: email.trim(),
          password,
        });

        // Fetch complete user details using the saved JWT.
        authenticatedUser = await getCurrentUser();
      }

      if (!authenticatedUser || !authenticatedUser.id) {
        throw new Error("Could not retrieve your account details.");
      }

      onAuthenticated(authenticatedUser);

    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  const styles = {
    page: {
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "24px",
      background: "#f5f6fb",
      fontFamily: "inherit",
    },
    card: {
      width: "100%",
      maxWidth: "430px",
      background: "#ffffff",
      borderRadius: "20px",
      padding: "36px",
      boxShadow: "0 12px 45px rgba(30, 41, 80, 0.08)",
      border: "1px solid #eceef5",
    },
    brand: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "10px",
      fontSize: "25px",
      fontWeight: 800,
      color: "#25244a",
      marginBottom: "32px",
    },
    logo: {
      width: "42px",
      height: "42px",
      borderRadius: "13px",
      background: "#6558e8",
      color: "white",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontSize: "27px",
      color: "#22213d",
      margin: "0 0 8px",
      textAlign: "center",
    },
    subtitle: {
      color: "#85869a",
      textAlign: "center",
      marginBottom: "28px",
      fontSize: "14px",
    },
    label: {
      display: "block",
      fontSize: "13px",
      fontWeight: 600,
      color: "#48485f",
      marginBottom: "8px",
    },
    inputWrap: {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      border: "1px solid #e4e5ef",
      borderRadius: "10px",
      padding: "0 13px",
      marginBottom: "19px",
      color: "#85869a",
      background: "#fff",
    },
    input: {
      width: "100%",
      height: "48px",
      border: "none",
      outline: "none",
      fontSize: "14px",
      color: "#29283e",
      background: "transparent",
    },
    submit: {
      width: "100%",
      height: "49px",
      border: "none",
      borderRadius: "10px",
      background: "#6558e8",
      color: "#fff",
      fontSize: "15px",
      fontWeight: 700,
      cursor: loading ? "wait" : "pointer",
      marginTop: "8px",
      opacity: loading ? 0.7 : 1,
    },
    error: {
      color: "#bd3030",
      background: "#fff0f0",
      border: "1px solid #ffdada",
      padding: "11px",
      borderRadius: "9px",
      fontSize: "13px",
      marginBottom: "17px",
    },
    switch: {
      textAlign: "center",
      color: "#77788d",
      fontSize: "14px",
      marginTop: "24px",
    },
    link: {
      border: "none",
      background: "none",
      color: "#6558e8",
      fontWeight: 700,
      cursor: "pointer",
      fontSize: "14px",
    },
    footer: {
      textAlign: "center",
      fontSize: "12px",
      color: "#a0a1b0",
      marginTop: "25px",
    },
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.brand}>
          <div style={styles.logo}>
            <Cloud size={24} />
          </div>
          <span>
            Cloud<span style={{ color: "#6558e8" }}>Vault</span>
          </span>
        </div>

        <h1 style={styles.title}>
          {isRegister ? "Create your account" : "Welcome back"}
        </h1>

        <p style={styles.subtitle}>
          {isRegister
            ? "Create an account to manage your cloud documents."
            : "Sign in to access your cloud workspace."}
        </p>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <label style={styles.label}>Full name</label>
              <div style={styles.inputWrap}>
                <User size={18} />
                <input
                  style={styles.input}
                  type="text"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </div>
            </>
          )}

          <label style={styles.label}>Email address</label>
          <div style={styles.inputWrap}>
            <Mail size={18} />
            <input
              style={styles.input}
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <label style={styles.label}>Password</label>
          <div style={styles.inputWrap}>
            <Lock size={18} />
            <input
              style={styles.input}
              type="password"
              placeholder={
                isRegister
                  ? "At least 8 characters"
                  : "Enter your password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={isRegister ? 8 : 1}
              maxLength={128}
              required
            />
          </div>

          {error && <div style={styles.error}>{error}</div>}

          <button
            type="submit"
            disabled={loading}
            style={styles.submit}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create account"
                : "Sign in"}

            {!loading && (
              <ArrowRight
                size={17}
                style={{
                  verticalAlign: "middle",
                  marginLeft: "8px",
                }}
              />
            )}
          </button>
        </form>

        <div style={styles.switch}>
          {isRegister
            ? "Already have an account? "
            : "Don't have an account? "}

          <button
            type="button"
            style={styles.link}
            onClick={() => {
              setMode(isRegister ? "login" : "register");
              setError("");
            }}
          >
            {isRegister ? "Sign in" : "Create account"}
          </button>
        </div>

        <div style={styles.footer}>
          © 2026 CloudVault · Powered by CloudPilot
        </div>
      </div>
    </div>
  );
}
