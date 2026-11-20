const crypto = require('crypto');
const express = require('express');
const prisma = require('../prisma');

const router = express.Router();
const TOO_MANY = 'Too many requests. Please try again later.';
const KEY_SALT = 'redcross-flow-public-forms-v1';
const JOB_LEVELS = [
  ['EmergencyMedicalResponseInstructor', 'Emergency Medical Response Instructor'],
  ['LifeguardingInstructor', 'Lifeguarding Instructor'],
  ['BasicLifeSupportInstructor', 'Basic Life Support Instructor'],
  ['CPRForProfessionalRescuersInstructor', 'CPR for Professional Rescuers Instructor'],
  ['FirstAidCPRAEDInstructor', 'First Aid/CPR/AED Instructor'],
  ['WaterSafetyInstructor', 'Water Safety Instructor'],
  ['AdvancedLifeSupportInstructor', 'Advanced Life Support Instructor'],
  ['PediatricAdvancedLifeSupportInstructor', 'Pediatric Advanced Life Support Instructor']
];

const REGISTER = [
  { slug: 'cpr_first_aed', label: 'CPR / First Aid / AED', kind: 'class' },
  { slug: 'lifeguarding', label: 'Lifeguarding', kind: 'class' }
];
const BOOKING = [
  { slug: 'on_site_cpr', label: 'On-Site CPR Training', kind: 'service' },
  { slug: 'first_aid_consult', label: 'First Aid Consultation', kind: 'service' },
  { slug: 'lifeguard_cert_event', label: 'Lifeguard Certification Event', kind: 'service' }
];
const PROGRAM_BY_SLUG = Object.fromEntries(
  [...REGISTER, ...BOOKING].map((program) => [program.slug, program])
);

function clientHash(req) {
  const address = req.ip || req.socket.remoteAddress || 'unknown-client';
  return crypto
    .createHash('sha256')
    .update(`${KEY_SALT}:${address}`)
    .digest('hex')
    .slice(0, 32);
}

function displayJobLevel(value) {
  const jobLevel = String(value || '');

  for (const [enumValue, label] of JOB_LEVELS) {
    if (jobLevel === enumValue) return label;

    const suffix = jobLevel.slice(enumValue.length);
    if (jobLevel.startsWith(enumValue)) {
      if (suffix === 'Trainee') return `${label} (Trainee)`;
      if (suffix === 'Trainer') return `${label} Trainer`;
      if (suffix === 'TrainerEducator') return `${label} Trainer Educator`;
    }
  }

  return jobLevel;
}

function words(value) {
  return value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0;
}

function programsFor(jobLevel) {
  const title = String(jobLevel || '');
  const pick = (slugs) => slugs.map((slug) => PROGRAM_BY_SLUG[slug]).filter(Boolean);

  if (/Lifeguarding|Water Safety/i.test(title)) {
    return pick(['lifeguarding', 'lifeguard_cert_event']);
  }
  if (/Emergency Medical Response/i.test(title)) {
    return pick(['cpr_first_aed', 'on_site_cpr', 'first_aid_consult']);
  }
  if (/Advanced Life Support/i.test(title)) {
    return pick(['cpr_first_aed', 'on_site_cpr']);
  }
  if (/Basic Life Support/i.test(title)) {
    return pick(['cpr_first_aed', 'on_site_cpr']);
  }
  if (/First Aid\/?CPR\/?AED/i.test(title)) {
    return pick(['cpr_first_aed', 'first_aid_consult', 'on_site_cpr']);
  }
  if (/CPR for Professional Rescuers/i.test(title)) {
    return pick(['cpr_first_aed', 'on_site_cpr']);
  }

  return pick(['cpr_first_aed', 'on_site_cpr']);
}

function bioFor(name, title) {
  const first = String(name || '').split(' ')[0] || 'Our instructor';
  const jobTitle = title || 'certified instructor';

  if (/Lifeguarding|Water Safety/i.test(jobTitle)) {
    return `${first} is a ${jobTitle} — calm, prepared, and dedicated to water safety and confident rescue response.`;
  }
  if (/Emergency Medical Response/i.test(jobTitle)) {
    return `${first} trains emergency medical response instructors — caring, thorough, and hands-on in every session.`;
  }
  if (/Advanced Life Support/i.test(jobTitle)) {
    return `${first} is a ${jobTitle} — precise, dedicated, and focused on advanced, life-saving care.`;
  }
  if (/Basic Life Support/i.test(jobTitle)) {
    return `${first} is a ${jobTitle} — kind, detail-oriented, and passionate about empowering everyday heroes.`;
  }
  if (/First Aid\/?CPR\/?AED/i.test(jobTitle)) {
    return `${first} is a ${jobTitle} — approachable, prepared, and committed to accessible life-saving education.`;
  }
  if (/CPR for Professional Rescuers/i.test(jobTitle)) {
    return `${first} is a ${jobTitle} — steady, skilled, and dedicated to responder readiness.`;
  }

  return `${first} is a ${jobTitle} — caring, prepared, and dedicated to hands-on, life-saving education.`;
}

async function withinPublicLimits(ipHash) {
  const now = Date.now();
  const [fromClient, appWide] = await Promise.all([
    prisma.certificationInquiry.count({
      where: {
        ip_hash: ipHash,
        created_date: { gte: new Date(now - 10 * 60_000) }
      }
    }),
    prisma.certificationInquiry.count({
      where: {
        created_date: { gte: new Date(now - 60 * 60_000) }
      }
    })
  ]);

  return fromClient < 5 && appWide < 60;
}

async function consumeFormToken(form, token, ipHash) {
  const value = String(token || '').trim();
  if (value.length < 32) return false;

  const now = new Date();
  const record = await prisma.publicFormToken.findFirst({
    where: {
      token: value,
      form,
      ip_hash: ipHash,
      used_at: null,
      expires_at: { gte: now }
    },
    select: { id: true }
  });
  if (!record) return false;

  const result = await prisma.publicFormToken.updateMany({
    where: {
      id: record.id,
      ip_hash: ipHash,
      used_at: null,
      expires_at: { gte: now }
    },
    data: { used_at: now }
  });

  return result.count === 1;
}

async function issueFormToken(req, res) {
  const form = String(req.body?.form || '').trim();
  if (form !== 'certification_inquiry') {
    return res.status(400).json({ error: 'Unknown form.' });
  }

  const ipHash = clientHash(req);
  const recent = await prisma.publicFormToken.count({
    where: {
      form,
      ip_hash: ipHash,
      created_date: { gte: new Date(Date.now() - 10 * 60_000) }
    }
  });
  if (recent >= 10) {
    return res.status(429).json({ error: TOO_MANY });
  }

  try {
    await prisma.publicFormToken.deleteMany({
      where: { expires_at: { lt: new Date(Date.now() - 24 * 60 * 60_000) } }
    });
  } catch (error) {
    console.error('EXPIRED PUBLIC FORM TOKEN CLEANUP ERROR', error);
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60_000);
  await prisma.publicFormToken.create({
    data: {
      id: crypto.randomUUID(),
      token,
      form,
      ip_hash: ipHash,
      expires_at: expiresAt
    }
  });

  return res.json({
    data: {
      token,
      expires_at: expiresAt.toISOString()
    }
  });
}

async function createCertificationInquiry(req, res) {
  const ipHash = clientHash(req);
  if (!(await withinPublicLimits(ipHash))) {
    return res.status(429).json({ error: TOO_MANY });
  }

  const body = req.body || {};
  const fullName = String(body.full_name || '').trim().slice(0, 100);
  const email = String(body.email || '').trim().slice(0, 120);
  const phone = String(body.phone || '').trim().slice(0, 30);
  const inquiry = String(body.inquiry || '').trim().slice(0, 6000);
  const addOns = String(body.add_ons || '').trim().slice(0, 4500);

  if (!fullName || !email || !inquiry) {
    return res.status(400).json({
      error: 'Name, email, and a description are required.'
    });
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }
  if (words(inquiry) > 200) {
    return res.status(400).json({
      error: 'The description must be 200 words or fewer.'
    });
  }
  if (words(addOns) > 150) {
    return res.status(400).json({
      error: 'The optional add-ons field must be 150 words or fewer.'
    });
  }

  const tokenValid = await consumeFormToken(
    'certification_inquiry',
    body.form_token,
    ipHash
  );
  if (!tokenValid) {
    return res.status(400).json({
      error: 'Your form session expired. Please reload the page and submit again.'
    });
  }

  const created = await prisma.certificationInquiry.create({
    data: {
      id: crypto.randomUUID(),
      full_name: fullName,
      email,
      phone,
      inquiry,
      add_ons: addOns,
      status: 'new',
      user_id: typeof req.user?.id === 'string' ? req.user.id : '',
      ip_hash: ipHash
    },
    select: { id: true }
  });

  return res.status(201).json({
    data: { inquiry_id: created.id }
  });
}

async function getPublicInstructors(res) {
  const staff = await prisma.staffProfile.findMany({
    where: { active: true },
    select: {
      id: true,
      full_name: true,
      job_level: true,
      about: true
    },
    orderBy: { full_name: 'asc' }
  });

  const instructors = staff
    .filter((person) => person.full_name && /Instructor/i.test(displayJobLevel(person.job_level)))
    .map((person) => {
      const title = displayJobLevel(person.job_level) || 'Instructor';
      const about = String(person.about || '').trim();

      return {
        id: person.id,
        name: person.full_name,
        title,
        bio: about ? about.slice(0, 280) : bioFor(person.full_name, title),
        programs: programsFor(title)
      };
    });

  return res.json({ data: { instructors } });
}

async function getPublicCatalog(res) {
  const [classes, services] = await Promise.all([
    prisma.classType.findMany({
      where: { active: true, currently_offered: true }
    }),
    prisma.publicService.findMany({
      where: { active: true },
      orderBy: { sort_order: 'asc' }
    })
  ]);

  return res.json({
    data: {
      classes: classes
        .filter((classType) => classType && classType.id)
        .map((classType) => ({
          id: classType.id,
          name: classType.name,
          description: classType.description,
          sku: classType.sku || '',
          delivery_type: classType.delivery_type || '',
          price: Number(classType.price) || 0,
          duration_minutes: Number(classType.duration_minutes) || 0,
          capacity: Number(classType.capacity) || 0,
          color: classType.color || '#dc2626'
        })),
      services: services
        .filter((service) => service && service.id)
        .map((service) => ({
          id: service.id,
          name: service.name,
          description: service.description,
          category: service.category,
          price: Number(service.price) || 0,
          duration_minutes: Number(service.duration_minutes) || 0,
          color: service.color || '#dc2626'
        }))
    }
  });
}

async function getStaffDirectory(res) {
  const staff = await prisma.staffProfile.findMany({
    where: { active: true },
    select: {
      id: true,
      user_id: true,
      full_name: true,
      preferred_name: true,
      job_level: true
    },
    orderBy: { full_name: 'asc' }
  });

  return res.json({
    data: {
      staff: staff
        .filter((person) => person.full_name)
        .map((person) => ({
          ...person,
          user_id: person.user_id || '',
          preferred_name: person.preferred_name || '',
          job_level: displayJobLevel(person.job_level)
        }))
    }
  });
}

router.post('/:name', async (req, res) => {
  try {
    switch (req.params.name) {
      case 'issueFormToken':
        return await issueFormToken(req, res);
      case 'createCertificationInquiry':
        return await createCertificationInquiry(req, res);
      case 'getPublicInstructors':
        return await getPublicInstructors(res);
      case 'getPublicCatalog':
        return await getPublicCatalog(res);
      case 'getStaffDirectory':
        return await getStaffDirectory(res);
      case 'getPendingSetup':
        return res.json({
          data: {
            needs_setup: false,
            username: '',
            role: 'admin',
            full_name: 'Developer'
          }
        });
      case 'loginWithUsername':
        return res.json({
          data: {
            status: 'ok',
            access_token: 'dev-token',
            user: {
              id: 'dev-user',
              full_name: 'Developer',
              email: 'dev@example.com',
              role: 'admin'
            }
          }
        });
      default:
        return res.status(404).json({
          error: `Function "${req.params.name}" not implemented`
        });
    }
  } catch (error) {
    console.error(`FUNCTION ${req.params.name} ERROR`, error);
    return res.status(500).json({
      error: error.message || 'Function failed'
    });
  }
});

module.exports = router;
