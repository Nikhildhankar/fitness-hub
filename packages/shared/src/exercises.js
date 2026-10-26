// Canonical Vocabularies from docs/SAFETY_RULES.md & db/schema.sql

export const BODY_REGIONS = [
  'neck',
  'upper_back',
  'lower_back',
  'shoulder_l',
  'shoulder_r',
  'elbow_l',
  'elbow_r',
  'wrist_hand_l',
  'wrist_hand_r',
  'chest',
  'core',
  'hip_l',
  'hip_r',
  'knee_l',
  'knee_r',
  'ankle_foot_l',
  'ankle_foot_r'
];

export const STRESS_TAGS = [
  'overhead',
  'axial_load',
  'spinal_flexion_loaded',
  'spinal_extension_loaded',
  'spinal_rotation',
  'hip_hinge',
  'deep_knee_flexion',
  'knee_valgus_risk',
  'impact',
  'single_leg',
  'ballistic',
  'heavy_grip',
  'wrist_extension_loaded',
  'shoulder_external_rotation_loaded',
  'shoulder_internal_rotation_loaded',
  'hanging',
  'isometric_hold',
  'high_rep_endurance',
  'balance_challenge'
];

export const MOVEMENT_PATTERNS = [
  'push',
  'pull',
  'squat',
  'hinge',
  'carry',
  'core',
  'mobility',
  'stretch',
  'cardio'
];

export const PLACES = ['home', 'gym', 'office', 'outdoor'];

export const CONTENT_STATUSES = ['draft', 'in_review', 'published', 'archived'];
