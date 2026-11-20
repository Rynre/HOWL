import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { ClipboardList, Loader2, CheckCircle2, Mail, Phone, Globe } from 'lucide-react';
import PublicHero from '@/components/public/PublicHero';

const MAX_INQUIRY_WORDS = 200;
const MAX_ADDON_WORDS = 150;

const wordCount = (t) => (t.trim() ? t.trim().split(/\s+/).filter(Boolean).length : 0);

export default function PublicBooking() {
  const topic = new URLSearchParams(window.location.search).get('topic') || '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [inquiry, setInquiry] = useState(topic ? `I'd like more information about ${topic}.` : '');
  const [addOns, setAddOns] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [formToken, setFormToken] = useState('');

  const inquiryWords = wordCount(inquiry);
  const addOnWords = wordCount(addOns);

  // Single-use token the backend requires before it will store an inquiry.
  const requestToken = async () => {
    const res = await base44.functions.invoke('issueFormToken', { form: 'certification_inquiry' });
    const data = res?.data || res;
    const token = data?.token || '';
    setFormToken(token);
    return token;
  };

  useEffect(() => { requestToken().catch(() => {}); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim() || !inquiry.trim()) {
      setError('Please provide your name, email, and a short description of your inquiry.');
      return;
    }
    setSubmitting(true);
    try {
      const token = formToken || (await requestToken());
      const res = await base44.functions.invoke('createCertificationInquiry', {
        full_name: name,
        email,
        phone,
        inquiry,
        add_ons: addOns,
        form_token: token,
      });
      const data = res?.data || res;
      if (data?.error) throw new Error(data.error);
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      requestToken().catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setName('');
    setEmail('');
    setPhone('');
    setInquiry('');
    setAddOns('');
    setError('');
    setSubmitted(false);
    setFormToken('');
    requestToken().catch(() => {});
  };

  return (
    <div className="font-inter">
      <PublicHero
        icon={ClipboardList}
        eyebrow="Class Certification Inquiry"
        title="Certification information request"
        subtitle="Ask about certifications, training requirements, scheduling, and next steps — no appointment needed. Our team will follow up with the details you need."
        accent="Be ready when it matters most."
      />

      <div className="max-w-5xl mx-auto px-4 py-12">
        <p className="max-w-3xl mx-auto text-center text-neutral-700 leading-relaxed">
          Looking for certification information, class availability, training requirements, or scheduling details?
          Submit your inquiry below and our team will contact you with the information and next steps.
        </p>

        {submitted ? (
          <div className="mt-10 max-w-xl mx-auto p-8 rounded-2xl border border-neutral-200 bg-white shadow-sm text-center">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="font-montserrat font-bold text-xl text-[#0d2a45]">Inquiry received</h2>
            <p className="mt-2 text-sm text-neutral-600">
              Thank you{name ? `, ${name.split(' ')[0]}` : ''}. Our team will contact you with the information and next steps.
            </p>
            <Button onClick={reset} className="mt-5 bg-[#0d2a45] hover:bg-[#1a305a] text-white">
              Submit another inquiry
            </Button>
          </div>
        ) : (
          <div className="mt-10 grid md:grid-cols-3 gap-6">
            {/* Inquiry form */}
            <form onSubmit={handleSubmit} className="md:col-span-2 p-6 md:p-8 rounded-2xl border border-neutral-200 bg-white shadow-sm space-y-6">
              <div>
                <h2 className="font-montserrat font-bold text-xl text-[#0d2a45]">Contact Information</h2>
                <div className="mt-4 space-y-4">
                  <div>
                    <Label htmlFor="inq-name">Full name *</Label>
                    <Input id="inq-name" value={name} onChange={(e) => setName(e.target.value)} required className="mt-1" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="inq-email">Email address *</Label>
                      <Input id="inq-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="inq-phone">Phone number</Label>
                      <Input id="inq-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="inq-desc">Description / Inquiry *</Label>
                <Textarea
                  id="inq-desc"
                  rows={6}
                  value={inquiry}
                  onChange={(e) => { if (wordCount(e.target.value) <= MAX_INQUIRY_WORDS) setInquiry(e.target.value); }}
                  placeholder="Tell us what you're looking for — certification questions, course requirements, scheduling concerns, or training needs."
                  className="mt-1"
                />
                <p className={`mt-1 text-xs ${inquiryWords >= MAX_INQUIRY_WORDS ? 'text-amber-600' : 'text-neutral-500'}`}>
                  {inquiryWords} / {MAX_INQUIRY_WORDS} words
                </p>
              </div>

              <div>
                <Label htmlFor="inq-addons">Optional Add-ons</Label>
                <Textarea
                  id="inq-addons"
                  rows={4}
                  value={addOns}
                  onChange={(e) => { if (wordCount(e.target.value) <= MAX_ADDON_WORDS) setAddOns(e.target.value); }}
                  placeholder="Optional — include any additional requests, accommodations, special circumstances, or extra information."
                  className="mt-1"
                />
                <p className={`mt-1 text-xs ${addOnWords >= MAX_ADDON_WORDS ? 'text-amber-600' : 'text-neutral-500'}`}>
                  {addOnWords} / {MAX_ADDON_WORDS} words
                </p>
              </div>

              {error && <p className="text-sm text-red-600 bg-red-50 rounded-md p-2">{error}</p>}

              <Button type="submit" disabled={submitting} className="w-full bg-[#0d2a45] hover:bg-[#1a305a] text-white">
                {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting…</> : 'Submit inquiry'}
              </Button>
            </form>

            {/* Direct contact */}
            <aside className="p-6 rounded-2xl bg-[#0d2a45] text-slate-100 h-fit">
              <h2 className="font-montserrat font-bold text-lg text-white">Contact us directly</h2>
              <p className="mt-2 text-sm text-slate-300">
                Questions about certifications, classes, scheduling, or training? Reach out any time.
              </p>
              <div className="mt-5 space-y-3 text-sm">
                <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#3ca9f5]" /> (XXX) XXX-XXXX</p>
                <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#3ca9f5]" /> info@heartofthewolf.com</p>
                <p className="flex items-center gap-2"><Globe className="w-4 h-4 text-[#3ca9f5]" /> heartofthewolf.com</p>
              </div>
            </aside>
          </div>
        )}

        <div className="mt-10 text-center text-sm text-neutral-500">
          Want to see what we teach?{' '}
          <Link to="/public/classes" className="text-[#1a305a] font-medium hover:underline">Browse the course catalog →</Link>
        </div>
      </div>
    </div>
  );
}