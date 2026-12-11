export const FIXTURE_EXERCISES = {
  backSquat: {
    id: '10000000-0000-0000-0000-000000000001',
    slug: 'barbell-back-squat',
    name: 'Barbell Back Squat',
    movement_pattern: 'squat',
    primary_muscles: ['quadriceps', 'glutes'],
    body_regions: [
      { region: 'knee_l', region_role: 'primary' },
      { region: 'knee_r', region_role: 'primary' },
      { region: 'hip_l', region_role: 'primary' },
      { region: 'hip_r', region_role: 'primary' },
      { region: 'lower_back', region_role: 'secondary' }
    ],
    stress_tags: ['axial_load', 'deep_knee_flexion', 'knee_valgus_risk'],
    equipment: ['barbell'],
    places: ['gym'],
    difficulty: 3,
    is_loaded: true
  },
  romanianDeadlift: {
    id: '10000000-0000-0000-0000-000000000002',
    slug: 'romanian-deadlift',
    name: 'Romanian Deadlift',
    movement_pattern: 'hinge',
    primary_muscles: ['hamstrings', 'glutes'],
    body_regions: [
      { region: 'hip_l', region_role: 'primary' },
      { region: 'hip_r', region_role: 'primary' },
      { region: 'lower_back', region_role: 'primary' }
    ],
    stress_tags: ['hip_hinge', 'axial_load', 'heavy_grip'],
    equipment: ['barbell'],
    places: ['gym'],
    difficulty: 2,
    is_loaded: true
  },
  overheadPress: {
    id: '10000000-0000-0000-0000-000000000003',
    slug: 'overhead-press',
    name: 'Overhead Press',
    movement_pattern: 'push',
    primary_muscles: ['shoulders', 'triceps'],
    body_regions: [
      { region: 'shoulder_l', region_role: 'primary' },
      { region: 'shoulder_r', region_role: 'primary' },
      { region: 'elbow_l', region_role: 'secondary' },
      { region: 'elbow_r', region_role: 'secondary' }
    ],
    stress_tags: ['overhead', 'axial_load'],
    equipment: ['barbell'],
    places: ['gym'],
    difficulty: 2,
    is_loaded: true
  },
  inclineBenchPress: {
    id: '10000000-0000-0000-0000-000000000004',
    slug: 'incline-dumbbell-press',
    name: 'Incline Dumbbell Press',
    movement_pattern: 'push',
    primary_muscles: ['chest', 'shoulders'],
    body_regions: [
      { region: 'chest', region_role: 'primary' },
      { region: 'shoulder_l', region_role: 'secondary' },
      { region: 'shoulder_r', region_role: 'secondary' }
    ],
    stress_tags: ['heavy_grip'],
    equipment: ['dumbbells', 'bench'],
    places: ['gym', 'home'],
    difficulty: 2,
    is_loaded: true
  },
  pullUp: {
    id: '10000000-0000-0000-0000-000000000005',
    slug: 'pull-up',
    name: 'Pull-Up',
    movement_pattern: 'pull',
    primary_muscles: ['upper_back', 'biceps'],
    body_regions: [
      { region: 'upper_back', region_role: 'primary' },
      { region: 'shoulder_l', region_role: 'primary' },
      { region: 'shoulder_r', region_role: 'primary' }
    ],
    stress_tags: ['hanging', 'heavy_grip'],
    equipment: ['pullup_bar', 'bodyweight'],
    places: ['gym', 'home', 'outdoors'],
    difficulty: 2,
    is_loaded: false
  },
  pushUp: {
    id: '10000000-0000-0000-0000-000000000006',
    slug: 'push-up',
    name: 'Push-Up',
    movement_pattern: 'push',
    primary_muscles: ['chest'],
    body_regions: [
      { region: 'chest', region_role: 'primary' },
      { region: 'core', region_role: 'secondary' }
    ],
    stress_tags: ['isometric_hold'],
    equipment: ['bodyweight'],
    places: ['gym', 'home', 'outdoors'],
    difficulty: 1,
    is_loaded: false
  },
  plank: {
    id: '10000000-0000-0000-0000-000000000007',
    slug: 'plank',
    name: 'Forearm Plank',
    movement_pattern: 'core',
    primary_muscles: ['core'],
    body_regions: [{ region: 'core', region_role: 'primary' }],
    stress_tags: ['isometric_hold'],
    equipment: ['bodyweight'],
    places: ['gym', 'home', 'outdoors'],
    difficulty: 1,
    is_loaded: false
  },
  dumbbellLateralRaise: {
    id: '10000000-0000-0000-0000-000000000008',
    slug: 'dumbbell-lateral-raise',
    name: 'Dumbbell Lateral Raise',
    movement_pattern: 'isolation',
    primary_muscles: ['shoulders'],
    body_regions: [
      { region: 'shoulder_l', region_role: 'primary' },
      { region: 'shoulder_r', region_role: 'primary' }
    ],
    stress_tags: [],
    equipment: ['dumbbells'],
    places: ['gym', 'home'],
    difficulty: 1,
    is_loaded: true
  }
};

export const FIXTURE_RULES = [
  // Acute lumbar disc herniation: block axial load
  {
    id: 'rule-disc-herniation-1',
    injury_area: 'lower_back',
    severity_band: 'high',
    requires_confirmed: false,
    match_stress_tag: 'axial_load',
    action: 'block',
    reason_user: 'Severe lower back injury: heavy compressive axial loading is strictly blocked.',
    applies_when_resolved: false,
    status: 'published'
  },
  // Shoulder impingement: modify overhead pressing to incline press
  {
    id: 'rule-shoulder-impingement-1',
    injury_area: 'shoulder_r',
    severity_band: 'moderate',
    requires_confirmed: false,
    match_stress_tag: 'overhead',
    action: 'modify',
    modify_to_exercise_id: '10000000-0000-0000-0000-000000000004', // Incline DB Press
    modify_note: 'Substitute strict overhead pressing with an incline angle (30-45 deg).',
    reason_user:
      'Right shoulder impingement: modify overhead movement to avoid subacromial pinching.',
    applies_when_resolved: false,
    status: 'published'
  },
  // Patellofemoral pain: warn on deep knee flexion
  {
    id: 'rule-patellofemoral-1',
    injury_area: 'knee_l',
    severity_band: 'moderate',
    requires_confirmed: false,
    match_stress_tag: 'deep_knee_flexion',
    action: 'warn',
    reason_user: 'Left knee pain: deep knee flexion increases patellofemoral joint contact stress.',
    applies_when_resolved: false,
    status: 'published'
  },
  // Hamstring prevention rule: applies during 8-week resolved window
  {
    id: 'rule-hamstring-prevention-1',
    injury_area: 'hip_r',
    severity_band: 'mild',
    requires_confirmed: false,
    match_stress_tag: 'hip_hinge',
    action: 'warn',
    reason_user: 'Recent right hamstring injury: monitor loading during loaded hip hinges.',
    applies_when_resolved: true,
    status: 'published'
  }
];

export const FIXTURE_INJURIES = {
  acuteLowerBackDisc: {
    id: 'inj-disc-1',
    area: 'lower_back',
    side: 'na',
    severity: 8,
    status: 'active'
  },
  rightShoulderImpingement: {
    id: 'inj-shoulder-1',
    area: 'shoulder_r',
    side: 'right',
    severity: 5,
    status: 'active'
  },
  leftPatellofemoralPain: {
    id: 'inj-knee-1',
    area: 'knee_l',
    side: 'left',
    severity: 4,
    status: 'active'
  },
  resolvedHamstringStrain: {
    id: 'inj-hamstring-1',
    area: 'hip_r',
    side: 'right',
    severity: 3,
    status: 'resolved',
    resolved_at: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString() // 3 weeks ago
  }
};

export const CLINICAL_FIXTURES = {
  exercises: FIXTURE_EXERCISES,
  rules: FIXTURE_RULES,
  injuries: FIXTURE_INJURIES
};
