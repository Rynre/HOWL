import React from 'react';
import { Users, Target, BookOpen, Activity, ShieldCheck, CheckCircle2, ExternalLink } from 'lucide-react';
import PublicHero from '@/components/public/PublicHero';

const TRAINING = [
  'CPR (Cardiopulmonary Resuscitation)',
  'AED (Automated External Defibrillator) Use',
  'First Aid',
  'Lifeguarding Skills',
  'Emergency Response Training',
];

const RESEARCH = [
  'Hundreds of thousands of cardiac arrests occur outside of hospitals each year.',
  'Survival rates can be very low when immediate assistance is not provided.',
  'Bystander CPR can significantly increase the chances of survival.',
  'AED use within the first few minutes of a cardiac arrest can dramatically improve outcomes.',
  'Every minute without CPR or defibrillation decreases the likelihood of survival.',
];

const FOCUS = [
  'Hands-on learning',
  'Real-world emergency scenarios',
  'Confidence building',
  'Skill retention',
  'Community preparedness',
];

const REFERENCES = [
  { label: 'CPR Success Rates and Survival Statistics', url: 'https://safetytrainingseminars.com/cpr-success-rates/' },
  { label: 'First Aid & CPR Training Essentials', url: 'https://www.c2cfirstaidaquatics.com/first-aid-cpr-training-essentials-3-things-you-need-to-know/' },
];

const Section = ({ icon: Icon, title, children, tint }) => (
  <section className={tint ? 'rounded-2xl bg-slate-50 border border-neutral-200 p-6 md:p-8' : ''}>
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-[#0d2a45]/10 flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5 text-[#0d2a45]" />
      </div>
      <h2 className="font-montserrat font-bold text-2xl text-[#0d2a45]">{title}</h2>
    </div>
    <div className="mt-4 space-y-4 text-neutral-700 leading-relaxed">{children}</div>
  </section>
);

const BulletList = ({ items, columns }) => (
  <ul className={`grid gap-2.5 ${columns ? 'sm:grid-cols-2' : ''}`}>
    {items.map((item) => (
      <li key={item} className="flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-[#3ca9f5] mt-1 shrink-0" />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

export default function PublicAbout() {
  return (
    <div className="font-inter">
      <PublicHero
        icon={Users}
        eyebrow="About us"
        title="Lifesaving education for our community"
        subtitle="A community-focused training organization dedicated to essential life-saving education and practical skills that work in the real world."
        accent="Prepared people make safer communities."
      />

      <div className="max-w-4xl mx-auto px-4 py-14 space-y-14">
        {/* Our Mission */}
        <Section icon={Target} title="Our Mission">
          <p>
            We are a community-focused training organization dedicated to providing essential life-saving
            education and practical skills that can be used in real-world situations. Our goal is to help
            individuals gain the knowledge, confidence, and preparedness needed to respond effectively during
            emergencies.
          </p>
          <div>
            <p className="font-montserrat font-semibold text-neutral-900">We offer training in:</p>
            <div className="mt-3">
              <BulletList items={TRAINING} columns />
            </div>
          </div>
          <p>
            Through high-quality instruction and hands-on learning experiences, we strive to prepare individuals
            to make a positive difference when it matters most.
          </p>
        </Section>

        {/* Our Story */}
        <Section icon={BookOpen} title="Our Story">
          <p>
            Founded by passionate college students, our organization was created with a simple vision: to make
            valuable life-saving education more accessible to the community.
          </p>
          <p>
            While we may be young, we bring dedication, enthusiasm, and a strong commitment to serving others. We
            believe that passion, hard work, and a genuine desire to help people are just as important as
            experience.
          </p>
          <p>
            Our mission extends beyond teaching certifications. We aim to strengthen our community by providing
            knowledge that can save lives and build confidence. Whether helping local businesses, schools,
            institutions, families, or individuals, we are committed to creating a safer and better-prepared
            community for everyone.
          </p>
        </Section>

        {/* Why This Training Matters */}
        <Section icon={Activity} title="Why This Training Matters" tint>
          <p>
            Emergency situations can happen anywhere and at any time. In many cases, immediate action from a
            trained bystander can significantly improve a person's chance of survival before emergency medical
            services arrive.
          </p>
          <div>
            <p className="font-montserrat font-semibold text-neutral-900">Research has shown that:</p>
            <div className="mt-3">
              <BulletList items={RESEARCH} />
            </div>
          </div>
          <p>
            These statistics highlight the importance of properly trained individuals who can act quickly and
            confidently during emergencies.
          </p>
        </Section>

        {/* Our Commitment to the Community */}
        <Section icon={ShieldCheck} title="Our Commitment to the Community">
          <p>We believe life-saving knowledge should be accessible, practical, and empowering.</p>
          <div>
            <p className="font-montserrat font-semibold text-neutral-900">Our training programs focus on:</p>
            <div className="mt-3">
              <BulletList items={FOCUS} columns />
            </div>
          </div>
          <p>
            By training everyday individuals, we help create stronger communities where more people are prepared
            to step forward and assist during emergencies.
          </p>
          <p>
            Our goal is simple: equip people with the skills, confidence, and knowledge needed to make a positive
            impact and potentially save lives.
          </p>
        </Section>

        {/* References */}
        <section className="border-t border-neutral-200 pt-10">
          <div className="rounded-2xl bg-slate-50 border border-neutral-200 p-6 md:p-8">
            <h2 className="font-montserrat font-bold text-lg text-[#0d2a45] uppercase tracking-wide">References</h2>
            <p className="mt-2 text-sm text-neutral-500">
              The information presented on this page is supported by the following resources:
            </p>
            <ol className="mt-5 space-y-3">
              {REFERENCES.map((r, i) => (
                <li key={r.url} className="flex items-start gap-3 text-sm">
                  <span className="w-6 h-6 rounded-full bg-[#0d2a45] text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#1a305a] hover:text-[#0d6fa8] hover:underline inline-flex items-center gap-1.5"
                    >
                      {r.label} <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <p className="text-xs text-neutral-500 break-all mt-0.5">{r.url}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}