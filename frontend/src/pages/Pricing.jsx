import { ArrowRight, Check, CircleHelp, Gauge, Layers3, UsersRound } from "lucide-react";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { SiteHeader } from "../components/SiteHeader";
import { me } from "../features/auth";
import { createPayment, loadRazorpay, verify } from "../features/payment";
import { setUserData } from "../../redux/userSlice";

const plans = [
  { name: "Start", description: "For trying out a focused agent and finding your rhythm.", price: "0", icon: Gauge, features: ["Create personal agents", "Chat with Autonix", "Explore agent workflows", "No card required"], action: "Start for free", free: true, to: "/agents/new" },
  { name: "Build", description: "For regular work that benefits from capable, connected agents.", price: "299", icon: Layers3, featured: true, planId: "pro", credits: 500, features: ["Everything in Start", "Connected Gmail and Calendar tools", "Approval controls for actions", "500 credits every month"], action: "Choose Build" },
  { name: "Together", description: "For small teams shaping repeatable work in one place.", price: "799", icon: UsersRound, planId: "team", credits: 2000, features: ["Everything in Build", "Shared agent workflows", "More room for active work", "2,000 credits every month"], action: "Choose Together" },
];

export function Pricing() {
  const dispatch = useDispatch();
  const [loadingPlan, setLoadingPlan] = useState("");
  const [message, setMessage] = useState("");

  async function handlePurchase(plan) {
    if (plan.free || loadingPlan) return;

    setLoadingPlan(plan.planId);
    setMessage("");
    try {
      const razorpayLoaded = await loadRazorpay();
      if (!razorpayLoaded) throw new Error("Razorpay could not be loaded. Check your internet connection.");

      const { order, plan: paidPlan, key_id: keyId } = await createPayment(plan.planId);
      const checkout = new window.Razorpay({
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Autonix AI",
        description: `${paidPlan.name} plan - ${paidPlan.credits} credits`,
        order_id: order.id,
        prefill: {},
        theme: { color: "#1d2422" },
        handler: async (response) => {
          try {
            const result = await verify(response);
            const updatedUser = await me();
            dispatch(setUserData(updatedUser));
            setMessage(`Payment successful. You now have ${result.credits} credits.`);
          } catch (error) {
            setMessage(error.response?.data?.message || "Payment was received, but verification failed. Please contact support.");
          } finally {
            setLoadingPlan("");
          }
        },
        modal: { ondismiss: () => setLoadingPlan("") },
      });
      checkout.on("payment.failed", () => {
        setMessage("Payment failed. No credits were added.");
        setLoadingPlan("");
      });
      checkout.open();
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || "Could not start payment.");
      setLoadingPlan("");
    }
  }

  return (
    <div className="app-shell pricing-page">
      <SiteHeader />
      <main className="pricing-main">
        <section className="pricing-intro">
          <p className="home-eyebrow">PRICING</p>
          <h1>Plans for the way you work.</h1>
          <div className="pricing-note"><CircleHelp size={15} /> All plans are billed monthly</div>
        </section>
        <section className="pricing-grid" aria-label="Monthly plans">
          {plans.map((plan) => {
            const Icon = plan.icon;
            return (
              <article className={`pricing-card${plan.featured ? " pricing-card-featured" : ""}`} key={plan.name}>
                {plan.featured && <div className="pricing-featured-label">Best fit for most work</div>}
                <div className="pricing-card-top">
                  <div className="pricing-icon"><Icon size={18} /></div>
                  <h2>{plan.name}</h2>
                  <p>{plan.description}</p>
                  <div className="pricing-price"><span className="pricing-currency">₹</span>{plan.price}<span className="pricing-period">/ month</span></div>
                </div>
                <div className="pricing-card-body">
                  <p className="pricing-included">Included</p>
                  <ul>{plan.features.map((feature) => <li key={feature}><Check size={15} /><span>{feature}</span></li>)}</ul>
                  {plan.free ? (
                    <a className={`pricing-action${plan.featured ? " pricing-action-primary" : ""}`} href={plan.to}>{plan.action}<ArrowRight size={15} /></a>
                  ) : (
                    <button className={`pricing-action${plan.featured ? " pricing-action-primary" : ""}`} type="button" onClick={() => handlePurchase(plan)} disabled={Boolean(loadingPlan)}>
                      {loadingPlan === plan.planId ? "Opening checkout..." : plan.action}<ArrowRight size={15} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
        {message && <p className="pricing-payment-message" role="status">{message}</p>}
      </main>
    </div>
  );
}
 
