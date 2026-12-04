import api from "../api";

export async function createPayment(plan) {
  const { data } = await api.post("/api/payment/create", { plan });
  return data;
}

export async function verify(body) {
  const { data } = await api.post("/api/payment/verify", body);
  return data;
}

export function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

