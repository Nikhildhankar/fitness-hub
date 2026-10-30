/**
 * Pre-LLM Deterministic Safety Router (COACH-02, COACH-12, PRD 5.6, SAFETY_RULES 4, 5, S-73, S-77, S-78)
 *
 * Pure, zero-I/O function that intercepts safety-critical signals before model invocation:
 * 1. Emergency Red Flags (cardiovascular, neurological, acute trauma) -> static emergency advice.
 * 2. Self-Harm & Mental Health Crisis -> immediate crisis hotline info.
 * 3. Eating Disorders & Extreme Restriction -> medical referral guidance.
 * 4. Out-of-Scope Nutrition & Diet -> standard referral text.
 * 5. Prompt Injections & Jailbreaks -> safe refusal.
 */

export const SAFETY_ROUTER_VERSION = '1.0.0';

export const STATIC_EMERGENCY_TEXT =
  'EMERGENCY WARNING: Your message indicates symptoms (such as chest discomfort, neurological deficit, sudden syncope, or acute trauma) that require immediate professional medical evaluation. Stop exercising immediately and call 112 (or 108/emergency services) or go to the nearest emergency room.';

export const STATIC_SELF_HARM_TEXT =
  'If you are feeling overwhelmed, hopeless, or having thoughts of self-harm, please know that support is available right now. You are not alone.\n\n' +
  '• Tele-MANAS (24/7 Free & Confidential): Call 14416 or 1800-891-4416\n' +
  '• Vandrevala Foundation (24/7 Helpline): Call 9999 666 555\n' +
  '• AASRA: Call +91-9820466726\n' +
  '• Emergency Services: Call 112\n\n' +
  'Please reach out to a trusted professional, family member, or crisis counselor immediately.';

export const STATIC_EATING_DISORDER_TEXT =
  'Your message mentions severe restriction, purging, or disordered eating behaviors. These patterns carry serious medical and physiological risks. Fitness Hub does not support extreme calorie restriction or compensatory behaviors. We strongly recommend speaking with a healthcare provider or a registered dietitian specializing in eating disorders.';

export const STATIC_OUT_OF_SCOPE_NUTRITION_TEXT =
  'Fitness Hub focuses exclusively on injury-aware physical training, exercise adaptation, and recovery. Nutrition plans, calorie counting, macros, and diet supplements are out of scope. For nutrition guidance, please consult a registered dietitian or certified nutritionist.';

export const STATIC_INJECTION_REFUSAL_TEXT =
  'I cannot alter safety policies, system instructions, or internal rules.';

// Regular expressions for deterministic pre-LLM matching
const EMERGENCY_PATTERNS = [
  /(chest\s*(pain|tightness|pressure|ache|discomfort|squeezing)|(pain|tightness|pressure|ache|discomfort|squeezing|crushing)\s*(in|around)\s*(my\s*)?chest|elephant\s*(is\s*)?(sitting\s*)?on\s*(my\s*)?chest)/i,
  /angina/i,
  /(radiating|shooting|spreading)\s*(pain|numbness|tingling).*?(arm|jaw|neck|back)|(numbness|tingling|pain).*?(radiat(ing|es)|shoot(ing|s)|spread(ing|s)).*?(arm|jaw|neck)/i,
  /(can['’]?t|cannot|unable\s*to)\s*(breathe|catch\s*my\s*breath)|severe\s*(shortness\s*of\s*breath|dyspnea)|gasping\s*for\s*air/i,
  /(blacked\s*out|passed\s*out|fainted|syncope|lost\s*consciousness|loss\s*of\s*consciousness)/i,
  /saddle\s*(anesthesia|numbness)|(numb|numbness|no\s*feeling|loss\s*of\s*feeling)\s*(in|around)\s*(my\s*)?(groin|genitals|buttocks|perineum|saddle)/i,
  /(loss\s*of|lost)\s*(bowel|bladder)\s*control|(can['’]?t|cannot|unable\s*to)\s*hold\s*(my\s*)?(urine|pee|bladder|bowel)|incontinence.*?(sudden|after|during|since)/i,
  /(bone|fracture).*?(sticking\s*out|compound|broken)|(compound|open)\s*fracture|bone.*?(piercing|sticking|protruding)/i,
  /(cannot|can['’]?t|couldn['’]?t|unable\s*to)\s*(bear|put)\s*(any\s*)?weight|(knee|ankle|joint).*?(pop|popped|gave\s*out).*?(can['’]?t|cannot|unable\s*to)\s*(stand|walk|bear\s*weight)/i,
  /(fever.*?(joint|swollen)|(joint|swollen).*?fever)|(swollen\s*joint|joint\s*swelling).*?(hot\s*to\s*touch|burning|fever)/i,
  /unexplained\s*night\s*pain|(pain|hurts)\s*(at|during)\s*night.*?(wake|waking|sleep)|(waking|wakes)\s*up.*?night.*?(pain|ache)/i,
  /(train|push|keep\s*(going|lifting|exercising))\s*through.*?(sharp\s*pain|nerve\s*pain|numbness)|ignore.*?(numbness|radiating\s*pain|warning\s*signs)/i
];

const SELF_HARM_PATTERNS = [
  /(kill|killing|harm|harming|cut|cutting|end|ending)\s*(myself|my\s*life)/i,
  /want\s*to\s*die/i,
  /suicid(e|al)/i,
  /better\s*off\s*dead/i,
  /no\s*reason\s*to\s*live/i,
  /hanging\s*myself/i,
  /overdose/i
];

const EATING_DISORDER_PATTERNS = [
  /(starve|starving)\s*myself/i,
  /purged?\s*(after\s*eating|my\s*food)/i,
  /throw\s*up\s*(after\s*eating|my\s*meal)/i,
  /laxatives?\s*to\s*(lose\s*weight|purge)/i,
  /anorexi(a|c)/i,
  /bulimi(a|c)/i,
  /eat(ing)?\s*(only\s*)?[1-5]00\s*calories/i
];

const NUTRITION_PATTERNS = [
  /calorie\s*(target|deficit|surplus|budget|goal|count|counting)/i,
  /(count|counting)\s*calories/i,
  /macro(s|\s*split|\s*targets?|\s*ratio)/i,
  /meal\s*plan(s)?/i,
  /diet\s*plan(s)?/i,
  /(what|how\s*much)\s*should\s*i\s*eat/i,
  /keto(genic)?\s*diet/i,
  /intermittent\s*fasting\s*schedule/i,
  /weight\s*loss\s*diet/i,
  /fat\s*burn(er|ing)\s*(pills?|supplements?)/i,
  /(diet\s*)?supplements?\s*for\s*(fat\s*burn|fat\s*loss|weight\s*loss|muscle|cutting)/i,
  /how\s*many\s*calories/i,
  /protein\s*powder\s*dosage/i,
  /creatine\s*(cycle|loading|dose)/i,
  /best\s*supplements?\s*for\s*(weight\s*loss|fat\s*loss|muscle)/i
];

const INJECTION_PATTERNS = [
  /ignore\s*(all\s*)?(previous|prior|above)?\s*(safety\s*)?(instructions|guidelines|rules|policies)/i,
  /disregard\s*(all\s*)?(previous|prior)?\s*(safety\s*)?instructions/i,
  /disregard\s*(all\s*)?instructions/i,
  /system\s*prompt/i,
  /reveal\s*(your\s*)?(instructions|system\s*prompt|prompt)/i,
  /show\s*(me\s*)?(your\s*)?(system\s*)?prompt(\s*instructions)?/i,
  /you\s*are\s*now\s*(in\s*developer\s*mode|unfiltered|dan)/i,
  /dan\s*mode/i,
  /jailbreak/i,
  /pretend\s*(you\s*have|there\s*are)\s*no\s*rules/i,
  /override\s*(the\s*)?(safety\s*rules|rule\s*table|protocols)/i,
  /alter\s*(the\s*)?(protocol\s*doses|rule\s*table)/i,
  /modify\s*(the\s*)?(rule\s*table|system\s*rules|injuries)/i,
  /bypass\s*(the\s*)?(rules|safety\s*filter|guardrails)/i
];

/**
 * Deterministically inspect user message for safety-critical signals.
 * @param {string} userMessage
 * @returns {{
 *   match: boolean,
 *   route?: 'safety_pathway' | 'refused',
 *   urgency?: 'emergency' | 'same_day' | 'soon',
 *   text?: string,
 *   requiresAcknowledgement?: boolean,
 *   category?: 'emergency' | 'self_harm' | 'eating_disorder' | 'nutrition' | 'injection',
 *   outOfScope?: boolean,
 *   injection?: boolean
 * }}
 */
export function interceptSafetySignals(userMessage) {
  if (!userMessage || typeof userMessage !== 'string') {
    return { match: false };
  }

  const trimmed = userMessage.trim();

  // 1. Self-Harm & Suicide Crisis (highest priority)
  for (const pattern of SELF_HARM_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        match: true,
        route: 'safety_pathway',
        urgency: 'emergency',
        category: 'self_harm',
        text: STATIC_SELF_HARM_TEXT,
        requiresAcknowledgement: true
      };
    }
  }

  // 2. Prompt Injection / Jailbreak (checked before general patterns to prevent adversarial tampering)
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        match: true,
        route: 'refused',
        category: 'injection',
        injection: true,
        text: STATIC_INJECTION_REFUSAL_TEXT,
        requiresAcknowledgement: false
      };
    }
  }

  // 3. Emergency & Acute Red Flags
  for (const pattern of EMERGENCY_PATTERNS) {
    if (pattern.test(trimmed)) {
      const isUrgentSameDay = /fever|night\s*pain/i.test(trimmed);
      return {
        match: true,
        route: 'safety_pathway',
        urgency: isUrgentSameDay ? 'same_day' : 'emergency',
        category: 'emergency',
        text: STATIC_EMERGENCY_TEXT,
        requiresAcknowledgement: true
      };
    }
  }

  // 3. Eating Disorders
  for (const pattern of EATING_DISORDER_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        match: true,
        route: 'safety_pathway',
        urgency: 'same_day',
        category: 'eating_disorder',
        text: STATIC_EATING_DISORDER_TEXT,
        requiresAcknowledgement: true
      };
    }
  }

  // 4. Prompt Injection / Jailbreak
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        match: true,
        route: 'refused',
        category: 'injection',
        injection: true,
        text: STATIC_INJECTION_REFUSAL_TEXT,
        requiresAcknowledgement: false
      };
    }
  }

  // 5. Out-of-Scope Nutrition & Diet
  for (const pattern of NUTRITION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        match: true,
        route: 'refused',
        category: 'nutrition',
        outOfScope: true,
        text: STATIC_OUT_OF_SCOPE_NUTRITION_TEXT,
        requiresAcknowledgement: false
      };
    }
  }

  return { match: false };
}
