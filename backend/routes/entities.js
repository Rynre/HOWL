const crypto = require('crypto');
const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

const MODEL_MAP = {
  Announcement: 'announcement',
  AnnouncementRead: 'announcementRead',
  Availability: 'availability',
  CancellationRequest: 'cancellationRequest',
  CertificationInquiry: 'certificationInquiry',
  ClassType: 'classType',
  Conversation: 'conversation',
  CourseCompletion: 'courseCompletion',
  CourseProgress: 'courseProgress',
  CustomRole: 'customRole',
  DigitalForm: 'digitalForm',
  EmergencyContact: 'emergencyContact',
  EmergencyProcedure: 'emergencyProcedure',
  EmployeeInvite: 'employeeInvite',
  Equipment: 'equipment',
  IncidentReport: 'incidentReport',
  LedgerEntry: 'ledgerEntry',
  LoginAlias: 'loginAlias',
  LoginEvent: 'loginEvent',
  Meeting: 'meeting',
  Message: 'message',
  PickupRequest: 'pickupRequest',
  PublicBooking: 'publicBooking',
  PublicService: 'publicService',
  Quote: 'quote',
  RolePermission: 'rolePermission',
  SafetyInspection: 'safetyInspection',
  ScheduledClass: 'scheduledClass',
  Shift: 'shift',
  StaffCertification: 'staffCertification',
  StaffProfile: 'staffProfile',
  TimeEntry: 'timeEntry',
  TimeOffRequest: 'timeOffRequest',
  TrainingItem: 'trainingItem'
};

const USER_OWNED_MODELS = new Set([
  'announcementRead',
  'courseCompletion',
  'certificationInquiry',
  'digitalForm',
  'ledgerEntry',
  'pickupRequest',
  'publicBooking',
  'staffCertification',
  'staffProfile',
  'timeEntry',
  'timeOffRequest'
]);

const ENUM_VALUE_MAPPINGS = {
  employment_status: {
    'Full-Time': 'Full_Time',
    'Part-Time': 'Part_Time',
    'Per Diem': 'Per_Diem',
    'On Leave': 'On_Leave',
    Probation: 'Probation',
    Suspended: 'Suspended',
    Terminated: 'Terminated'
  },
  job_level: Object.fromEntries(
    Object.entries({
      'Emergency Medical Response Instructor': 'EmergencyMedicalResponseInstructor',
      'Lifeguarding Instructor': 'LifeguardingInstructor',
      'Basic Life Support Instructor': 'BasicLifeSupportInstructor',
      'CPR for Professional Rescuers Instructor': 'CPRForProfessionalRescuersInstructor',
      'First Aid/CPR/AED Instructor': 'FirstAidCPRAEDInstructor',
      'Water Safety Instructor': 'WaterSafetyInstructor',
      'Advanced Life Support Instructor': 'AdvancedLifeSupportInstructor',
      'Pediatric Advanced Life Support Instructor': 'PediatricAdvancedLifeSupportInstructor'
    }).flatMap(([label, prismaValue]) => [
      [label, prismaValue],
      [`${label} (Trainee)`, `${prismaValue}Trainee`],
      [`${label} Trainer`, `${prismaValue}Trainer`],
      [`${label} Trainer Educator`, `${prismaValue}TrainerEducator`]
    ])
  )
};

const CLIENT_ENUM_VALUE_MAPPINGS = Object.fromEntries(
  Object.entries(ENUM_VALUE_MAPPINGS).map(([field, mappings]) => [
    field,
    Object.fromEntries(
      Object.entries(mappings).map(([label, prismaValue]) => [prismaValue, label])
    )
  ])
);

const DATE_ONLY_FIELDS = new Set([
  'completion_date',
  'form_date',
  'follow_up_date',
  'date',
  'preferred_date',
  'issue_date',
  'expiration_date',
  'last_reminded_date',
  'birthday',
  'hire_date',
  'start_date',
  'end_date'
]);

const DATE_TIME_FIELDS = new Set([
  'acknowledged_at',
  'approved_at',
  'break_end',
  'break_start',
  'class_start_time',
  'clock_in',
  'clock_out',
  'date_time',
  'decided_at',
  'end_time',
  'expires_at',
  'item_start_time',
  'last_failure_at',
  'last_message_at',
  'lunch_end',
  'lunch_start',
  'locked_until',
  'name_change_requested_at',
  'occurred_at',
  'read_at',
  'reviewed_at',
  'sent_at',
  'signed_at',
  'start_time',
  'used_at'
]);

const SEPARATE_DATE_TIME_MODELS = new Set([
  'meeting',
  'scheduledClass',
  'shift'
]);

class EntityValidationError extends Error {}

function normalizeDateValue(field, value) {
  if (!DATE_ONLY_FIELDS.has(field) || typeof value !== 'string') return value;

  const date = normalizeDatePart(value);
  if (!date) return value;

  const dateTime = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(dateTime.getTime()) ||
    dateTime.toISOString().slice(0, 10) !== date
  ) {
    throw new EntityValidationError(`Invalid ${field} date`);
  }

  return dateTime.toISOString();
}

function normalizeDatePart(value) {
  if (typeof value !== 'string') return null;

  const isoMatch = value.match(/^(\d{4}-\d{2}-\d{2})(?:T.*)?$/);
  if (isoMatch) return isoMatch[1];

  const usMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!usMatch) return null;

  return `${usMatch[3]}-${usMatch[1].padStart(2, '0')}-${usMatch[2].padStart(2, '0')}`;
}

function normalizeTimePart(value) {
  const match = value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] || 0);
  const meridiem = match[4]?.toUpperCase();

  if (minutes > 59 || seconds > 59) return null;

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (meridiem === 'PM' ? 12 : 0);
  } else if (hours > 23) {
    return null;
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function combineDateAndTime(dateValue, timeValue, field) {
  const date = normalizeDatePart(dateValue);
  const time = normalizeTimePart(timeValue);

  if (!date || !time) {
    throw new EntityValidationError(`Invalid ${field}; provide a valid date and time`);
  }

  const dateTime = new Date(`${date}T${time}.000Z`);
  if (
    Number.isNaN(dateTime.getTime()) ||
    dateTime.toISOString().slice(0, 10) !== date
  ) {
    throw new EntityValidationError(`Invalid ${field}; provide a valid date and time`);
  }

  return dateTime.toISOString();
}

function normalizeDateTimeValue(field, value, data) {
  if (!DATE_TIME_FIELDS.has(field) || typeof value !== 'string' || value === '') {
    return value;
  }

  const localDateTime = value.match(/^(\d{4}-\d{2}-\d{2})T(.+)$/);
  if (localDateTime) {
    const dateTimeValue = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
      ? value
      : `${value}Z`;
    const dateTime = new Date(dateTimeValue);

    if (Number.isNaN(dateTime.getTime())) {
      throw new EntityValidationError(`Invalid ${field} DateTime`);
    }

    return dateTime.toISOString();
  }

  const separateDateTime = value.match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s+(.+)$/);
  if (separateDateTime) {
    return combineDateAndTime(separateDateTime[1], separateDateTime[2], field);
  }

  if (/^\d{1,2}:\d{2}/.test(value)) {
    return combineDateAndTime(
      data.date || data.start_date || data.preferred_date,
      value,
      field
    );
  }

  return value;
}

function normalizeDateTimeValues(data, modelName) {
  for (const [field, value] of Object.entries(data)) {
    data[field] = normalizeDateTimeValue(field, value, data);
  }

  if (SEPARATE_DATE_TIME_MODELS.has(modelName)) {
    delete data.date;
  }
}

function normalizeEnumValues(data) {
  for (const [field, mappings] of Object.entries(ENUM_VALUE_MAPPINGS)) {
    if (!Object.prototype.hasOwnProperty.call(data, field)) continue;

    if (Object.prototype.hasOwnProperty.call(mappings, data[field])) {
      data[field] = mappings[data[field]];
    } else if (!Object.values(mappings).includes(data[field])) {
      throw new EntityValidationError(
        `Invalid ${field} value. Expected one of: ${Object.keys(mappings).join(', ')}`
      );
    }
  }
}

function serializeRecord(record, modelName) {
  const serialized = { ...record };

  if (modelName === 'scheduledClass' && serialized.instructor_id === null) {
    serialized.instructor_id = 'unassigned';
  }
  if (modelName === 'shift' && serialized.staff_id === null) {
    serialized.staff_id = 'unassigned';
  }

  for (const [field, mappings] of Object.entries(CLIENT_ENUM_VALUE_MAPPINGS)) {
    if (
      Object.prototype.hasOwnProperty.call(serialized, field) &&
      Object.prototype.hasOwnProperty.call(mappings, serialized[field])
    ) {
      serialized[field] = mappings[serialized[field]];
    }
  }

  for (const [field, value] of Object.entries(serialized)) {
    if (DATE_ONLY_FIELDS.has(field) && value instanceof Date) {
      serialized[field] = value.toISOString().slice(0, 10);
    }
  }

  return serialized;
}

function sanitizePayload(data, modelName, create = false) {
  const sanitized = { ...data };

  for (const [key, value] of Object.entries(sanitized)) {
    if (value === '') {
      sanitized[key] = null;
    } else {
      sanitized[key] = normalizeDateValue(key, value);
    }
  }

  if (create && !sanitized.id) {
    sanitized.id = crypto.randomUUID();
  }

  if (modelName === 'scheduledClass' && sanitized.instructor_id === 'unassigned') {
    sanitized.instructor_id = null;
  }
  if (modelName === 'shift' && sanitized.staff_id === 'unassigned') {
    sanitized.staff_id = null;
  }

  normalizeDateTimeValues(sanitized, modelName);
  normalizeEnumValues(sanitized);
  return sanitized;
}

router.get('/:entity', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    const limit = req.query.limit
      ? parseInt(req.query.limit, 10)
      : undefined;

    let orderBy;

    if (req.query.sort) {
      const field = req.query.sort.startsWith('-')
        ? req.query.sort.substring(1)
        : req.query.sort;

      const direction = req.query.sort.startsWith('-')
        ? 'desc'
        : 'asc';

      orderBy = {
        [field]: direction
      };
    }

    let where = {};

if (req.query.filter) {
  try {
    const rawFilter = JSON.parse(req.query.filter);

    where = {};

    for (const [key, value] of Object.entries(rawFilter)) {
      if (
        value &&
        typeof value === 'object' &&
        !Array.isArray(value)
      ) {
        if ('$in' in value) {
          where[key] = {
            in: value.$in.map((item) => normalizeDateValue(key, item))
          };
        } else if ('$gte' in value) {
          where[key] = {
            gte: normalizeDateValue(key, value.$gte)
          };
        }
      } else {
        where[key] = normalizeDateValue(key, value);
      }
    }
  } catch (err) {
    return res.status(400).json({
      error: 'Invalid filter JSON'
    });
  }
}

    const records = await prisma[modelName].findMany({
      where,
      take: limit,
      orderBy
    });

    res.json(records.map((record) => serializeRecord(record, modelName)));
  } catch (error) {
    console.error('LIST ENTITY ERROR', error);
    res.status(500).json({
      error: error.message
    });
  }
});

router.post('/:entity', async (req, res) => {
  let modelName;
  try {
    modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    const data = sanitizePayload(req.body, modelName, true);
    data.created_by_id = req.user.id;
    if (USER_OWNED_MODELS.has(modelName)) {
      data.user_id = req.user.id;
    }
    if (modelName === 'digitalForm') {
      data.submitted_by_id = req.user.id;
      const accountExists = await prisma.user.findUnique({
        where: { id: data.submitted_by_id },
        select: { id: true }
      });
      if (!accountExists) {
        return res.status(400).json({
          error: 'The submitting account does not exist. Sign in again and retry.'
        });
      }

      const logPayload = { ...data };
      for (const field of [
        'title',
        'assigned_to_name',
        'submitted_by_name',
        'body',
        'acknowledgment_statement',
        'signature_text',
        'signature_image_url',
        'document_url',
        'notes'
      ]) {
        if (logPayload[field]) logPayload[field] = '[redacted]';
      }
      if (process.env.NODE_ENV !== 'production') {
        console.info('DIGITAL FORM CREATE PAYLOAD', logPayload);
      }
    }

    const record = await prisma[modelName].create({
      data
    });

    res.status(201).json(serializeRecord(record, modelName));
  } catch (error) {
    console.error('CREATE ENTITY ERROR', error);
    const status = error.status || (error instanceof EntityValidationError || error.code === 'P2003' ? 400 : 500);
    const message = modelName === 'digitalForm' && error.code === 'P2003'
      ? 'The submitting account must exist before a Digital Form can be saved.'
      : error.message;
    res.status(status).json({ error: message });
  }
});

router.post('/:entity/bulk', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    if (
      !Array.isArray(req.body) ||
      req.body.some((record) => !record || typeof record !== 'object' || Array.isArray(record))
    ) {
      return res.status(400).json({
        error: 'Expected an array of entity records'
      });
    }

    if (req.body.length === 0) {
      return res.status(201).json([]);
    }

    const records = await prisma.$transaction(
      req.body.map((record) => {
        const data = sanitizePayload(record, modelName, true);
        data.created_by_id = req.user.id;
        if (USER_OWNED_MODELS.has(modelName)) {
          data.user_id = req.user.id;
        }
        if (modelName === 'digitalForm') {
          data.submitted_by_id = req.user.id;
        }
        return prisma[modelName].create({
          data
        });
      })
    );

    res.status(201).json(records.map((record) => serializeRecord(record, modelName)));
  } catch (error) {
    console.error('BULK CREATE ENTITY ERROR', error);
    res.status(error instanceof EntityValidationError ? 400 : 500).json({
      error: error.message
    });
  }
});

router.patch('/:entity/bulk', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    if (
      !Array.isArray(req.body) ||
      req.body.some(
        (record) =>
          !record ||
          typeof record !== 'object' ||
          Array.isArray(record) ||
          typeof record.id !== 'string' ||
          record.id.length === 0
      )
    ) {
      return res.status(400).json({
        error: 'Expected an array of entity records with an id'
      });
    }

    if (req.body.length === 0) {
      return res.json([]);
    }

    const records = await prisma.$transaction(
      req.body.map(({ id, ...patch }) => {
        const data = sanitizePayload(patch, modelName);
        delete data.created_by_id;
        delete data.created_by;
        delete data.user_id;
        delete data.submitted_by_id;
        return prisma[modelName].update({
          where: { id },
          data
        });
      })
    );

    res.json(records.map((record) => serializeRecord(record, modelName)));
  } catch (error) {
    console.error('BULK UPDATE ENTITY ERROR', error);
    res.status(error instanceof EntityValidationError ? 400 : 500).json({
      error: error.message
    });
  }
});

router.patch('/:entity/:id', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    const data = sanitizePayload(req.body, modelName);
    delete data.created_by_id;
    delete data.created_by;
    delete data.user_id;
    delete data.submitted_by_id;

    const record = await prisma[modelName].update({
      where: {
        id: req.params.id
      },
      data
    });

    res.json(serializeRecord(record, modelName));
  } catch (error) {
    console.error('UPDATE ENTITY ERROR', error);
    res.status(error instanceof EntityValidationError ? 400 : 500).json({
      error: error.message
    });
  }
});

router.delete('/:entity/:id', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    await prisma[modelName].delete({
      where: {
        id: req.params.id
      }
    });

    res.json({
      success: true
    });
  } catch (error) {
    console.error('DELETE ENTITY ERROR', error);
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;