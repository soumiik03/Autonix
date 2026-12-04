import { ArrowRight, Check, CircleHelp, Gauge, Layers3, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { SiteHeader } from "../components/SiteHeader";

const plans = [
  { name: "Start", description: "For trying out a focused agent and finding your rhythm.", price: "0", icon: Gauge, features: ["Create personal agents", "Chat with Autonix", "Explore agent workflows", "No card required"], action: "Start for free", to: "/agents/new" },
  { name: "Build", description: "For regular work that benefits from capable, connected agents.", price: "299", icon: Layers3, featured: true, features: ["Everything in Start", "Connected Gmail and Calendar tools", "Approval controls for actions", "Priority workspace access"], action: "Choose Build", to: "/chat" },
  { name: "Together", description: "For small teams shaping repeatable work in one place.", price: "799", icon: UsersRound, features: ["Everything in Build", "Shared agent workflows", "More room for active work", "A workspace for your team"], action: "Choose Together", to: "/chat" },
];

export function Pricing() {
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
                  <Link className={`pricing-action${plan.featured ? " pricing-action-primary" : ""}`} to={plan.to}>{plan.action}<ArrowRight size={15} /></Link>
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
 
