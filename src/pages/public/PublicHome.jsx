import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Image } from '@/components/ui/image';
import { LifeBuoy, Heart, Mountain, ArrowRight, Users, Wrench, BookOpen, GraduationCap, ClipboardList, Sparkles, Loader2, UserCheck, ShieldCheck } from 'lucide-react';
import CourseCard from '@/components/public/CourseCard';

const LOGO_URL = 'https://media.base44.com/images/public/6a8485a9b202a97da1d71f16/2e4185f9b_CompanyLogo.png';
const HERO_BG = 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80';

const LIFEGUARD_IMG = 'https://media.base44.com/images/public/6a8485a9b202a97da1d71f16/9433f3948_generated_image.png';
const CPR_IMG = 'https://media.base44.com/images/public/6a8485a9b202a97da1d71f16/8648e6290_generated_image.png';
const WILDERNESS_IMG = 'https://media.base44.com/images/public/6a8485a9b202a97da1d71f16/1707746d0_generated_image.png';

const PILLARS = [
  { icon: LifeBuoy, title: 'Lifeguard', body: 'Gain the skills and confidence to keep others safe in and around the water.', color: '#8B1A1A', image: LIFEGUARD_IMG },
  { icon: Heart, title: 'First Aid, CPR & AED', body: 'Learn how to respond to injuries, perform CPR, and use an AED in life-threatening situations.', color: '#1E4A7A', image: CPR_IMG },
  { icon: Mountain, title: 'Wilderness & Remote First Aid', body: 'Be ready for the unexpected — in the backcountry, remote areas, and beyond.', color: '#2D4A2D', image: WILDERNESS_IMG },
];

const LEARN = [
  'Life-saving skills for everyday and emergency situations',
  'First Aid, CPR & AED (combined class)',
  'Wilderness & Remote First Aid',
  'Group & Private Training',
  'Certification Options',
  'Flexible Scheduling',
];

const MORE = [
  { icon: Users, label: 'Custom Classes' },
  { icon: Wrench, label: 'On-Site Training' },
  { icon: Mountain, label: 'All Skill Levels Welcome' },
  { icon: BookOpen, label: 'Workshops & Specialty Courses' },
];

export default function PublicHome() {
  const [instructors, setInstructors] = useState([]);
  const [loadingInst, setLoadingInst] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await base44.functions.invoke('getPublicInstructors', {});
        const data = res?.data || res;
        if (alive && !data?.error) setInstructors(data.instructors || []);
      } catch { /* non-fatal */ } finally {
        if (alive) setLoadingInst(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <div className="font-inter">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <img src={HERO_BG} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0d2a45]/95 via-[#0d2a45]/80 to-[#0d2a45]/60" />
        <div className="relative max-w-6xl mx-auto px-4 py-16 md:py-28">
          <div className="flex items-center gap-4">
            <Image src={LOGO_URL} alt="Heart of the Wolf logo" fittingType="fit" className="h-24 w-24 md:h-28 md:w-28 drop-shadow-lg" />
            <div>
              <h1 className="font-montserrat font-bold text-2xl md:text-4xl text-white leading-none">Heart of the Wolf</h1>
              <p className="mt-1.5 text-[11px] md:text-sm tracking-[0.25em] text-slate-200 uppercase">Lifesaving & Preparedness LLC</p>
            </div>
          </div>

          <div className="mt-10 max-w-2xl">
            <p className="text-xs md:text-sm tracking-[0.3em] font-semibold text-slate-200 uppercase">Train • Prepare • Respond • Save Lives</p>
            <h2 className="mt-4 font-montserrat font-extrabold text-3xl md:text-5xl text-white leading-tight">Professional Training. Prepared Communities. Lives Saved.</h2>
            <p className="mt-4 text-base md:text-lg text-slate-200">Gain the knowledge, confidence, and hands-on skills needed to respond effectively in emergencies and protect the people around you.</p>
            <p className="mt-6 font-montserrat font-bold text-xl md:text-2xl text-[#3ca9f5]">Be Ready When It Matters Most</p>
            <p className="mt-2 text-sm md:text-base text-slate-300">Practical training that strengthens individuals, families, workplaces, and communities.</p>
          </div>

          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/public/booking" className="inline-flex items-center gap-2 bg-[#3ca9f5] text-[#0d2a45] font-semibold px-5 py-3 rounded-lg hover:bg-white transition-colors">
              <ClipboardList className="w-4 h-4" /> Certification Inquiry
            </Link>
            <Link to="/public/classes" className="inline-flex items-center gap-2 bg-white/10 border border-white/40 text-white font-semibold px-5 py-3 rounded-lg hover:bg-white/20 transition-colors">
              <GraduationCap className="w-4 h-4" /> View Classes
            </Link>
          </div>
        </div>
      </section>

      {/* Three course cards (poster-inspired split design) */}
      <section className="max-w-[1400px] mx-auto px-4 py-16 grid md:grid-cols-3 gap-6">
        {PILLARS.map((p) => (
          <CourseCard key={p.title} icon={p.icon} title={p.title} description={p.body} image={p.image} color={p.color} />
        ))}
      </section>

      {/* What You'll Learn / And More */}
      <section className="bg-[#0d2a45] text-white">
        <div className="max-w-6xl mx-auto px-4 py-16 grid md:grid-cols-2 gap-10">
          <div>
            <h2 className="font-montserrat font-bold text-2xl md:text-3xl">What You'll Learn</h2>
            <ul className="mt-5 space-y-3">
              {LEARN.map((item) => (
                <li key={item} className="flex items-start gap-3 text-slate-200">
                  <Mountain className="w-5 h-5 text-[#3ca9f5] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-montserrat font-bold text-2xl md:text-3xl">And More...</h2>
            <div className="mt-5 grid sm:grid-cols-2 gap-4">
              {MORE.map((m) => (
                <div key={m.label} className="flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10">
                  <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <m.icon className="w-5 h-5 text-[#3ca9f5]" />
                  </div>
                  <span className="text-sm text-slate-100">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Booking & registration entry */}
      <section className="max-w-6xl mx-auto px-4 py-16 grid md:grid-cols-2 gap-6">
        <Link to="/public/booking" className="group p-7 rounded-2xl border border-neutral-200 hover:border-[#3ca9f5] hover:shadow-md transition-all">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-xl bg-[#0d2a45]/10 flex items-center justify-center"><ClipboardList className="w-6 h-6 text-[#0d2a45]" /></div>
            <h3 className="font-montserrat font-bold text-xl">Class Certification Inquiry</h3>
          </div>
          <p className="text-sm text-neutral-600">Ask about certifications, training requirements, and scheduling options.</p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-[#1a305a] font-medium text-sm">Send an inquiry <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" /></span>
        </Link>
        <Link to="/public/classes" className="group p-7 rounded-2xl border border-neutral-200 hover:border-[#3ca9f5] hover:shadow-md transition-all">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-xl bg-[#0d2a45]/10 flex items-center justify-center"><GraduationCap className="w-6 h-6 text-[#0d2a45]" /></div>
            <h3 className="font-montserrat font-bold text-xl">Our Classes</h3>
          </div>
          <p className="text-sm text-neutral-600">Earn recognized Red Cross certification through instructor-led courses.</p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-[#1a305a] font-medium text-sm">View the course catalog <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" /></span>
        </Link>
      </section>

      {/* Instructors */}
      <section id="instructors" className="max-w-6xl mx-auto px-4 pb-20">
        <div className="text-center mb-8">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#1a305a] bg-slate-100 rounded-full px-3 py-1 mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Meet the team
          </span>
          <h2 className="font-montserrat font-bold text-2xl md:text-3xl">Our instructors</h2>
          <p className="mt-2 text-neutral-600">Caring, certified professionals dedicated to your preparedness.</p>
        </div>
        {loadingInst ? (
          <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>
        ) : instructors.length === 0 ? (
          <p className="text-center text-neutral-500 text-sm">Instructor profiles coming soon.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {instructors.map((inst) => {
              const initials = inst.name.split(' ').map((p) => p[0]).slice(0, 2).join('');
              return (
                <Link key={inst.id} to={`/public/instructor/${inst.id}`} className="p-5 rounded-xl border border-neutral-200 hover:border-[#3ca9f5] hover:shadow-sm transition-all flex flex-col">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#0d2a45] text-white flex items-center justify-center font-semibold shrink-0">{initials}</div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{inst.name}</p>
                      <p className="text-xs text-[#1a305a] truncate">{inst.title}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-neutral-600 flex-1">{inst.bio}</p>
                  {inst.programs?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {inst.programs.slice(0, 3).map((p) => (
                        <span key={p.slug} className="text-[11px] bg-slate-100 text-neutral-600 rounded-full px-2 py-0.5">{p.label}</span>
                      ))}
                    </div>
                  )}
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm text-[#1a305a] font-medium"><UserCheck className="w-4 h-4" /> View profile</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Final CTA band */}
      <section className="bg-[#0d2a45] text-white">
        <div className="max-w-6xl mx-auto px-4 py-12 text-center">
          <ShieldCheck className="w-8 h-8 text-[#3ca9f5] mx-auto mb-3" />
          <h2 className="font-montserrat font-bold text-2xl md:text-3xl">Ready to learn to save a life?</h2>
          <p className="mt-2 text-slate-200">Join a class or book on-site training today.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/public/booking" className="inline-flex items-center gap-2 bg-[#3ca9f5] text-[#0d2a45] font-semibold px-5 py-3 rounded-lg hover:bg-white transition-colors">Certification Inquiry</Link>
            <Link to="/public/classes" className="inline-flex items-center gap-2 bg-white/10 border border-white/40 text-white font-semibold px-5 py-3 rounded-lg hover:bg-white/20 transition-colors">View Classes</Link>
          </div>
        </div>
      </section>
    </div>
  );
}