import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Button } from "../components/Button.jsx";
import { FormField } from "../components/FormField.jsx";
import { AuthLayout } from "../layouts/AuthLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
    setErrors({ ...errors, [event.target.name]: "" });
    setSubmitError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (form.name.trim().length < 2) nextErrors.name = "Name must be at least 2 characters";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = "Enter a valid email address";
    if (form.password.length < 8) nextErrors.password = "Use at least 8 characters";
    else if (new TextEncoder().encode(form.password).length > 72) nextErrors.password = "Password must be 72 bytes or fewer";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    setSubmitError("");
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate("/", { replace: true });
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      description="Make a little room for better conversations."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-[#3158db] hover:underline">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</p>}
        <FormField label="Your name" name="name" type="text" autoComplete="name" placeholder="How should we call you?" value={form.name} onChange={updateField} error={errors.name} />
        <FormField label="Email address" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={updateField} error={errors.email} />
        <FormField label="Password" name="password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={updateField} error={errors.password} />
        <p className="px-1 text-xs leading-5 text-slate-500">Use 8 or more characters. Your password is stored securely.</p>
        <Button type="submit" loading={loading} className="mt-2 w-full">Create account</Button>
      </form>
    </AuthLayout>
  );
}
