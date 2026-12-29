import { useState } from "react";
import PageMeta from "@/components/PageMeta";
import { Package, Truck, MapPin, Building2, Mail, Phone } from "lucide-react";

// Standalone page — deliberately NOT wrapped in the shared Layout/Header/Footer:
// Onreach is a separate legal entity (Onreach Ltd) being set up for its own
// Meta Business verification, so it must not carry GoSendeet's own site chrome.
// Hosted here as a page for now; move it to its own domain/site once ready
// to deploy, per the Direction 2 ("Bold brand-forward") mockup.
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
      <header className="flex items-center justify-between px-6 md:px-12 py-5 max-w-6xl mx-auto">
        <span className="font-clash font-bold text-xl text-[#064E3B]">Onreach</span>
        <nav className="hidden md:flex items-center gap-8 text-sm text-neutral600">
          <a href="#about" className="hover:text-[#064E3B] transition-colors">About</a>
          <a href="#services" className="hover:text-[#064E3B] transition-colors">Services</a>
          <a href="#contact" className="hover:text-[#064E3B] transition-colors">Contact</a>
        </nav>
      </header>

      {/* Hero */}
      <section className="hero-gradient rounded-3xl md:mx-6 mx-4 overflow-hidden">
        <div className="max-w-6xl mx-auto px-8 md:px-16 py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h1 className="font-clash font-bold text-5xl md:text-6xl text-white leading-tight mb-5">
              Onreach
            </h1>
            <p className="text-white/90 text-lg md:text-xl mb-8 max-w-md">
              Logistics, delivery, and distribution built for businesses and individuals.
            </p>
            <a
              href="#contact"
              className="inline-block bg-white text-[#064E3B] font-semibold px-6 py-3 rounded-full hover:bg-white/90 transition-colors"
            >
              Get in touch
            </a>
          </div>
          <div className="hidden md:flex justify-center">
            <Truck className="text-white/90" size={180} strokeWidth={1.25} />
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="max-w-6xl mx-auto px-6 md:px-12 py-16 md:py-20">
        <h2 className="font-clash font-bold text-3xl text-[#064E3B] mb-4">About Onreach</h2>
        <p className="text-neutral600 leading-relaxed max-w-2xl">
          Onreach Ltd is a logistics and delivery company based in Lagos, Nigeria,
          providing reliable logistics, delivery, and distribution solutions for
          individuals and businesses across Nigeria.
        </p>
      </section>

      {/* Services */}
      <section id="services" className="max-w-6xl mx-auto px-6 md:px-12 pb-16 md:pb-24">
        <h2 className="font-clash font-bold text-3xl text-[#064E3B] mb-8">Our Services</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
        <div className="max-w-6xl mx-auto px-6 md:px-12 py-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <span className="font-clash font-semibold text-lg">Onreach</span>
          <div className="flex flex-col md:flex-row gap-4 md:gap-8 text-sm text-white/80">
            <span className="flex items-start gap-2">
              <MapPin size={16} className="mt-0.5 shrink-0" />
              19 Bankole Araba Street, off Cacatin Road, Mosan, Ipaja, Lagos, Nigeria
            </span>
            <a href="mailto:maikieepilat.oke@gmail.com" className="flex items-center gap-2 hover:text-white">
              <Mail size={16} />
              maikieepilat.oke@gmail.com
            </a>
            <a href="tel:+2348162699622" className="flex items-center gap-2 hover:text-white">
              <Phone size={16} />
              +234 816 269 9622
            </a>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-6 md:px-12 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-2 text-xs text-white/50">
          <span>© {year} Onreach Ltd. All rights reserved.</span>
          <span className="flex gap-4">
            <a href="/privacy" className="hover:text-white/80">Privacy Policy</a>
            <a href="/terms" className="hover:text-white/80">Terms</a>
            <a href="/" className="hover:text-white/80">A product by GoSendeet</a>
          </span>
        </div>
      </footer>
    </div>
  );
};

export default Onreach;
