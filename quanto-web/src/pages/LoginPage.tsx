import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuanto } from "../store/quantoStore";

export const LoginPage: React.FC = () => {
  const { state, login, notify } = useQuanto();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin@svs");
  const [password, setPassword] = useState("quanto@123");
  const [resetMode, setResetMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setError("Please enter the user name.");
      return;
    }
    if (!password.trim()) {
      setError("Please enter the password.");
      return;
    }
    setError("");
    await login(username.trim(), password);
    navigate("/submenusub_wh");
  };

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !newPassword || newPassword !== confirmPassword) {
      setError("User name and matching new password are required.");
      return;
    }
    setError("");
    setResetMode(false);
    setPassword(newPassword);
    notify("Password updated successfully", "success");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundImage:
          "linear-gradient(rgba(10, 18, 28, 0.45), rgba(10, 18, 28, 0.55)), url('/clientside/assets/images/Textile-Software.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 400,
          background: "#ffffff",
          borderRadius: 16,
          padding: "28px 30px 22px",
          boxShadow: "0 18px 45px rgba(0, 0, 0, 0.35)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <img
            src="/clientside/assets/images/companylogo-v1.png"
            alt="Quanto - retailing reinvented"
            style={{ maxWidth: 230, height: "auto" }}
          />
        </div>

        {!resetMode ? (
          <form onSubmit={handleSignIn}>
            <div className="form-group">
              <label style={{ fontWeight: 500, color: "#333" }}>User Name</label>
              <input
                type="text"
                className="form-control"
                placeholder="User Name"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label style={{ fontWeight: 500, color: "#333" }}>Password</label>
              <input
                type="password"
                className="form-control"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && <div className="text-danger" style={{ fontSize: 12, marginBottom: 10 }}>{error}</div>}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              style={{ backgroundColor: "#3c8dbc", borderColor: "#367fa9", fontWeight: 500 }}
            >
              Sign In
            </button>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 14,
                fontSize: 12,
              }}
            >
              <span style={{ color: "#e65100", fontWeight: 500 }}>{state.license.key}</span>
              <button
                type="button"
                className="btn btn-link btn-xs"
                onClick={() => {
                  setError("");
                  setResetMode(true);
                }}
              >
                Reset-Password
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleReset}>
            <div className="form-group">
              <label>User Name</label>
              <input className="form-control input-sm" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Current Password</label>
              <input type="password" className="form-control input-sm" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="form-group">
              <label>New Password</label>
              <input type="password" className="form-control input-sm" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Confirm Password</label>
              <input type="password" className="form-control input-sm" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
            {error && <div className="text-danger" style={{ fontSize: 12, marginBottom: 8 }}>{error}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                Change Password
              </button>
              <button type="button" className="btn btn-default btn-sm" onClick={() => setResetMode(false)}>
                Back
              </button>
            </div>
          </form>
        )}

        <div style={{ marginTop: 14, paddingTop: 10, borderTop: "1px solid #f0f0f0", fontSize: 11, color: "#666", textAlign: "center" }}>
          Roles: <code>admin@svs</code> / <code>quanto@123</code> &middot; <code>accounts@svs</code> / <code>accounts@123</code> &middot; <code>counter@svs</code> / <code>staff@123</code>
        </div>
      </div>

      <div style={{ marginTop: 16, color: "#ffffff", fontSize: 12, textShadow: "0 1px 3px rgba(0,0,0,0.8)" }}>
        &copy; 2017 All rights reserved. | STORE SOFT SOLUTION PVT.LTD
      </div>
    </div>
  );
};
