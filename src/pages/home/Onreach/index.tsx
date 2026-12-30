import { useState } from "react";
import PageMeta from "@/components/PageMeta";
import { Package, Truck, MapPin, Building2, Mail, Phone } from "lucide-react";

// Standalone page — deliberately NOT wrapped in the shared Layout/Header/Footer:
// Onreach is a separate legal entity (Onreach Ltd) being set up for its own
// Meta Business verification, so it must not carry GoSendeet's own site chrome.
// Hosted here as a page for now; move it to its own domain/site once ready
// to deploy, per the Direction 1 ("Minimal / SaaS") mockup.
const SERVICES = [
  { icon: Package, label: "Pickup & Delivery", description: "Fast, reliable pickup and delivery across Lagos and beyond." },
  { icon: Truck, label: "Courier Network", description: "A trusted network for secure and timely deliveries nationwide." },
  { icon: MapPin, label: "Real-Time Tracking", description: "Track your items from pickup to delivery, in real time." },
  { icon: Building2, label: "Business Logistics", description: "Flexible logistics and distribution solutions to keep your business moving." },
];

const Onreach = () => {
  const [year] = useState(() => new Date().getFullYear());

  return (
    <div className="font-instrument text-black bg-white">
      <PageMeta
        title="Onreach — Logistics, Delivery & Distribution"
        description="Onreach Ltd is a logistics and delivery company based in Lagos, Nigeria, providing reliable logistics, delivery, and distribution solutions for individuals and businesses."
        path="/onreach"
        noIndex
      />

      {/* Header */}
      <header className="flex items-center justify-between px-6 md:px-12 py-6 max-w-5xl mx-auto border-b border-neutral200">
        <span className="font-clash font-bold text-xl text-[#064E3B]">Onreach</span>
        <nav className="flex items-center gap-4 md:gap-8 text-xs md:text-sm text-neutral600">
          <a href="#about" className="hover:text-[#064E3B] transition-colors">About</a>
          <a href="#services" className="hover:text-[#064E3B] transition-colors">Services</a>
          <a href="#contact" className="hover:text-[#064E3B] transition-colors">Contact</a>
        </nav>
      </header>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-6 md:px-12 py-12 md:py-24 grid md:grid-cols-2 gap-8 md:gap-10 items-center">
        <div>
          <h1 className="font-clash font-bold text-4xl sm:text-5xl md:text-6xl text-black leading-tight mb-4 md:mb-5">
            Onreach
          </h1>
          <p className="text-neutral600 text-base md:text-xl mb-6 md:mb-8 max-w-md">
            Logistics, delivery, and distribution built for businesses and individuals.
          </p>
          <a
            href="#services"
            className="inline-block bg-[#064E3B] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#043527] transition-colors"
          >
            Our Services
          </a>
        </div>
        <div className="hidden md:flex justify-center items-center gap-1 text-[#064E3B]">
          <div className="flex flex-col gap-2 opacity-60">
            <span className="block h-0.5 w-8 rounded-full bg-current" />
            <span className="block h-0.5 w-5 rounded-full bg-current" />
            <span className="block h-0.5 w-3 rounded-full bg-current" />
          </div>
          <Truck size={160} strokeWidth={1.25} />
        </div>
      </section>

      {/* About */}
      <section id="about" className="max-w-5xl mx-auto px-6 md:px-12 py-14 md:py-16 border-t border-neutral200">
        <h2 className="font-clash font-bold text-3xl text-black mb-4">About Onreach</h2>
        <p className="text-neutral600 leading-relaxed max-w-2xl">
          Onreach Ltd is a logistics and delivery company based in Lagos, Nigeria,
          providing reliable logistics, delivery, and distribution solutions for
          individuals and businesses across Nigeria.
        </p>
      </section>

      {/* Services */}
      <section id="services" className="max-w-5xl mx-auto px-6 md:px-12 py-14 md:py-16 border-t border-neutral200">
        <h2 className="font-clash font-bold text-3xl text-black mb-8">Our Services</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {SERVICES.map(({ icon: Icon, label, description }) => (
            <div
              key={label}
              className="rounded-2xl border border-neutral200 p-5 hover:shadow-md transition-shadow"
            >
              <div className="w-10 h-10 rounded-lg bg-[#DCFCE7] flex items-center justify-center mb-4">
                <Icon className="text-[#064E3B]" size={20} />
              </div>
              <p className="font-semibold text-sm mb-1">{label}</p>
              <p className="text-xs text-neutral500 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="bg-[#022C22] text-white">
        <div className="max-w-5xl mx-auto px-6 md:px-12 py-8 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6 sm:gap-y-3 text-sm">
          <span className="font-clash font-semibold">Onreach</span>
          <span className="flex items-center gap-1.5 text-white/70">
            <MapPin size={14} className="shrink-0" />
            19 Bankole Araba Street, off Cacatin Road, Mosan, Ipaja, Lagos, Lagos State, Nigeria
          </span>
          <a
            href="mailto:maikieepilat.oke@gmail.com"
            className="flex items-center gap-1.5 text-white/70 hover:text-white"
          >
            <Mail size={14} />
            maikieepilat.oke@gmail.com
          </a>
          <a href="tel:+2348162699622" className="flex items-center gap-1.5 text-white/70 hover:text-white">
            <Phone size={14} />
            +234 816 269 9622
          </a>
          <span className="flex gap-4 text-xs">
            <a href="/privacy" className="text-white/70 hover:text-white">Privacy Policy</a>
            <a href="/terms" className="text-white/70 hover:text-white">Terms</a>
          </span>
        </div>
        <div className="max-w-5xl mx-auto px-6 md:px-12 pb-5 flex flex-col md:flex-row md:items-center md:justify-between gap-1 text-xs text-white/40">
          <span>© {year} Onreach Ltd. All rights reserved.</span>
          <a href="/" className="hover:text-white/70">A product by GoSendeet</a>
        </div>
      </footer>
    </div>
  );
};

export default Onreach;
