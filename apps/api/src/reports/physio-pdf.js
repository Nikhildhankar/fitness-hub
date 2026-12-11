/**
 * Physio Clinical Summary PDF Generator (REHAB-12, H8, S-01)
 *
 * Generates valid PDF 1.4 document containing:
 * - Active injuries, affected body region, side, severity history
 * - Active rehab protocol and current phase graduation progress
 * - Completed session history with pain scores before/after
 * - Recorded flare-ups and suspected triggers
 * - Mandatory medical disclaimer
 * - Zero progress photos or unnecessary PII
 */

/**
 * Escapes characters for PDF literal text strings.
 */
function escapePdfText(text) {
  if (!text) return '';
  return String(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Generate a valid PDF 1.4 binary buffer.
 * @param {object} params
 * @param {string} params.userId
 * @param {string} params.from
 * @param {string} params.to
 * @param {Array<string>} params.include
 * @param {Array<object>} [params.injuries]
 * @param {Array<object>} [params.rehabPlans]
 * @param {Array<object>} [params.rehabLogs]
 * @param {Array<object>} [params.sessions]
 * @param {Array<object>} [params.flareUps]
 * @param {Array<object>} [params.returnStages]
 * @returns {Buffer} Valid PDF 1.4 buffer
 */
export function generatePhysioPdf({
  userId,
  from,
  to,
  include = ['sessions', 'symptoms', 'rehab', 'injuries'],
  injuries = [],
  rehabPlans = [],
  rehabLogs = [],
  sessions = [],
  flareUps = [],
  returnStages = []
}) {
  const lines = [];

  lines.push('FITNESS HUB - PHYSIOTHERAPY CLINICAL REPORT');
  lines.push('================================================================');
  lines.push(`Reporting Period: ${from} to ${to}`);
  lines.push(`Patient ID: ${userId.slice(0, 8)}... (Anonymized Patient Reference)`);
  lines.push(`Generated: ${new Date().toISOString().slice(0, 10)}`);
  lines.push('');
  lines.push('MANDATORY CLINICAL DISCLAIMER:');
  lines.push('This summary report contains functional movement tracking and self-reported');
  lines.push('symptoms logged by the patient for review by their qualified physiotherapist');
  lines.push('or physician. It does not constitute medical diagnosis, clinical prognosis,');
  lines.push('or algorithmic recovery percentage.');
  lines.push('----------------------------------------------------------------');
  lines.push('');

  // 1. Injuries Section
  if (include.includes('injuries')) {
    lines.push('1. ACTIVE INJURIES & REPORTED SEVERITY');
    lines.push('----------------------------------------------------------------');
    if (injuries.length === 0) {
      lines.push('No active injury records found.');
    } else {
      for (const inj of injuries) {
        lines.push(`- Region: ${inj.area} | Severity: ${inj.severity}/10 | Status: ${inj.status}`);
        if (inj.onset_on) lines.push(`  Onset Date: ${inj.onset_on}`);
        if (inj.clinician_confirmed) lines.push(`  Clinician Confirmed: Yes`);
      }
    }
    lines.push('');
  }

  // 2. Rehab Section
  if (include.includes('rehab')) {
    lines.push('2. PHYSIO REHAB PROTOCOL & GRADUATION PROGRESS');
    lines.push('----------------------------------------------------------------');
    if (rehabPlans.length === 0) {
      lines.push('No active rehab protocol enrolled.');
    } else {
      for (const plan of rehabPlans) {
        lines.push(`Protocol: ${plan.protocolTitle || 'Clinician Prescribed'}`);
        lines.push(
          `Current Phase: ${plan.phaseName || plan.state} (Phase ${plan.phasePosition || 1})`
        );
        lines.push(`Status: ${plan.state} | Enrolled: ${plan.startedOn || 'Active'}`);
        if (plan.reviewer) {
          lines.push(
            `Clinical Reviewer: ${plan.reviewer.name} (${plan.reviewer.registrationNumber || 'Registered'})`
          );
        }
      }
    }

    if (returnStages.length > 0) {
      lines.push('');
      lines.push('Return-to-Sport Functional Ladder:');
      for (const stg of returnStages) {
        const confirmedText = stg.confirmedAt
          ? `[CONFIRMED ${stg.confirmedAt.slice(0, 10)}]`
          : '[PENDING]';
        lines.push(`- Stage ${stg.position}: ${stg.name} ${confirmedText}`);
      }
    }
    lines.push('');
  }

  // 3. Symptoms & Flare-Ups Section
  if (include.includes('symptoms')) {
    lines.push('3. SYMPTOM LOG, PAIN TRENDS & ACUTE FLARE-UPS');
    lines.push('----------------------------------------------------------------');
    if (rehabLogs.length === 0 && flareUps.length === 0) {
      lines.push('No symptom logs or flare-ups recorded in this period.');
    } else {
      if (rehabLogs.length > 0) {
        lines.push('Daily Rehab Pain Ratings:');
        for (const log of rehabLogs.slice(0, 15)) {
          const pb = log.painBefore != null ? `${log.painBefore}/10` : 'N/A';
          const pa = log.painAfter != null ? `${log.painAfter}/10` : 'N/A';
          lines.push(`- ${log.date || log.on_date}: Pain Before: ${pb} -> Pain After: ${pa}`);
        }
      }

      if (flareUps.length > 0) {
        lines.push('');
        lines.push('Acute Flare-Up Incidents:');
        for (const fl of flareUps) {
          const triggers =
            (fl.suspectedTriggers || fl.suspected_triggers || []).join(', ') || 'None reported';
          lines.push(`- Date: ${fl.date || (fl.at ? fl.at.slice(0, 10) : 'Recent')}`);
          lines.push(`  Suspected Triggers: ${triggers}`);
          if (fl.note) lines.push(`  Context: "${fl.note}"`);
        }
      }
    }
    lines.push('');
  }

  // 4. Workout Sessions Section
  if (include.includes('sessions')) {
    lines.push('4. LOADED TRAINING SESSIONS');
    lines.push('----------------------------------------------------------------');
    if (sessions.length === 0) {
      lines.push('No workout sessions logged in this period.');
    } else {
      for (const s of sessions.slice(0, 10)) {
        lines.push(
          `- Date: ${s.date || s.local_date} | Effort: ${s.perceivedEffort || s.perceived_effort || 'Normal'}`
        );
      }
    }
    lines.push('');
  }

  lines.push('================================================================');
  lines.push('END OF CLINICAL REPORT - CONFIDENTIAL MEDICAL DATA');

  // Build PDF 1.4 syntax
  let textStream = 'BT\n/F1 9 Tf\n20 TL\n40 760 Td\n';
  for (const line of lines) {
    if (line === '') {
      textStream += 'T*\n';
    } else {
      textStream += `(${escapePdfText(line)}) '\n`;
    }
  }
  textStream += 'ET';

  const streamBytes = Buffer.from(textStream, 'utf-8');

  // PDF Objects
  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
  const obj3 =
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n';
  const obj4 = `4 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${textStream}\nendstream\nendobj\n`;
  const obj5 = '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n';

  const header = '%PDF-1.4\n';
  let offset = header.length;

  const offsets = [];
  offsets.push(offset); // obj 1
  offset += Buffer.byteLength(obj1, 'utf-8');

  offsets.push(offset); // obj 2
  offset += Buffer.byteLength(obj2, 'utf-8');

  offsets.push(offset); // obj 3
  offset += Buffer.byteLength(obj3, 'utf-8');

  offsets.push(offset); // obj 4
  offset += Buffer.byteLength(obj4, 'utf-8');

  offsets.push(offset); // obj 5
  offset += Buffer.byteLength(obj5, 'utf-8');

  const xrefOffset = offset;
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (const o of offsets) {
    xref += `${String(o).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const fullPdf = header + obj1 + obj2 + obj3 + obj4 + obj5 + xref + trailer;
  return Buffer.from(fullPdf, 'utf-8');
}
