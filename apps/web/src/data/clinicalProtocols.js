/**
 * Clinical Physical Therapy Rehabilitation Protocols (REHAB-01, REHAB-02)
 * All protocols are grounded in published clinical research.
 */

export const CLINICAL_PROTOCOLS = [
  {
    id: 'proto-knee-1',
    area: 'knee_r',
    matchKeywords: ['knee', 'patellar', 'itb'],
    areaName: 'Right Knee',
    title: 'Patellar Tendon Loading & Motor Control Progression',
    clinicalSource: 'Malliaras et al. (2015) British Journal of Sports Medicine',
    phases: [
      {
        id: 'p1',
        position: 1,
        name: 'Protect (Tissue Sparing & Isometrics)',
        goals: ['Spanish squat holds (5 x 45s)', 'Pain reduction to <= 2/10'],
        stopThreshold: { maxPain: 2 }
      },
      {
        id: 'p2',
        position: 2,
        name: 'Mobilise (Active ROM & Motor Control)',
        goals: [
          'Controlled knee extension (90°-45° safe range)',
          'Terminal knee extensions with band'
        ],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p3',
        position: 3,
        name: 'Strengthen (Progressive Loading)',
        goals: ['Eccentric decline squats', 'Leg press bilateral to unilateral progression'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p4',
        position: 4,
        name: 'Return (Functional Capacity & Plyometrics)',
        goals: ['Depth drops to bilateral landing', 'Gradual return to running/cutting'],
        stopThreshold: { maxPain: 4 }
      }
    ],
    stages: [
      {
        id: 's1',
        position: 1,
        name: 'Box Squat to 90 degrees',
        confirmed_at: null,
        criteria: ['Full controlled descent', 'Zero pain next day']
      },
      {
        id: 's2',
        position: 2,
        name: 'Full Depth Back Squat (Light Load)',
        confirmed_at: null,
        criteria: ['Equal bilateral velocity', 'Pain <= 2/10']
      },
      {
        id: 's3',
        position: 3,
        name: 'Walking Lunges with Bodyweight',
        confirmed_at: null,
        criteria: ['Symptom-free for 2 consecutive weeks']
      }
    ],
    criteria: [
      {
        id: 'c1',
        label: 'Pain <= 2/10 during daily walking for 7 consecutive days',
        completed: false
      },
      { id: 'c2', label: 'Pain-free active knee extension through full range', completed: false },
      { id: 'c3', label: 'Single-leg wall sit tolerance (3 x 30s)', completed: false }
    ]
  },
  {
    id: 'proto-shoulder-1',
    area: 'shoulder_r',
    matchKeywords: ['shoulder', 'biceps_tendon', 'ac_joint'],
    areaName: 'Shoulder (Rotator Cuff)',
    title: 'Rotator Cuff & Subacromial Sparing Protocol',
    clinicalSource: 'Cools et al. (2014) Rotator Cuff Rehabilitation Framework',
    phases: [
      {
        id: 'p1',
        position: 1,
        name: 'Protect (Scapular Unloading)',
        goals: ['Subacromial space preservation', 'Isometric external rotations at 0° abduction'],
        stopThreshold: { maxPain: 2 }
      },
      {
        id: 'p2',
        position: 2,
        name: 'Mobilise (Scapulohumeral Rhythm)',
        goals: ['Serratus wall slides', 'Chest-supported dumbbell rows (no anterior pinch)'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p3',
        position: 3,
        name: 'Strengthen (Dynamic Loading)',
        goals: ['Landmine presses', 'Controlled dumbbell scaption in scapular plane'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p4',
        position: 4,
        name: 'Return (Overhead Functional Return)',
        goals: ['Overhead barbell/kettlebell stability', 'Ballistic rebound catches'],
        stopThreshold: { maxPain: 4 }
      }
    ],
    stages: [
      {
        id: 's1',
        position: 1,
        name: 'Chest-Supported Row with 20kg',
        confirmed_at: null,
        criteria: ['No anterior shoulder pinch', 'Clean scapular retraction']
      },
      {
        id: 's2',
        position: 2,
        name: 'Half-Kneeling Landmine Press',
        confirmed_at: null,
        criteria: ['Pain <= 2/10 during 3 sets of 10']
      },
      {
        id: 's3',
        position: 3,
        name: 'Full Overhead Barbell Press',
        confirmed_at: null,
        criteria: ['Symptom-free active overhead range for 14 days']
      }
    ],
    criteria: [
      {
        id: 'c1',
        label: 'Pain-free reaching overhead to touch top of door frame',
        completed: false
      },
      {
        id: 'c2',
        label: 'Side-lying external rotation tolerance (3 x 15 reps at 2 kg)',
        completed: false
      },
      { id: 'c3', label: 'Serratus wall slide full range without compensation', completed: false }
    ]
  },
  {
    id: 'proto-lumbar-1',
    area: 'lumbar',
    matchKeywords: ['lumbar', 'spine', 'back', 'si_joint'],
    areaName: 'Lumbar Spine (Lower Back)',
    title: 'Non-Specific Mechanical Low Back Rehab Protocol',
    clinicalSource: 'McGill (2016) Low Back Disorders Clinical Foundation',
    phases: [
      {
        id: 'p1',
        position: 1,
        name: 'Protect (Spinal Calming & Unloading)',
        goals: ['Cat-cow flows', 'Bird-dog isometric holds (5 x 10s)'],
        stopThreshold: { maxPain: 2 }
      },
      {
        id: 'p2',
        position: 2,
        name: 'Mobilise (Core Stiffness & Anti-Rotation)',
        goals: ['Pallof press', 'Side plank holds', 'Glute bridges without lumbar hyperextension'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p3',
        position: 3,
        name: 'Strengthen (Hinge Pattern Integration)',
        goals: ['Trap bar deadlift from 4-inch blocks', 'Suitcase carries with neutral spine'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p4',
        position: 4,
        name: 'Return (Full Range & Impact Resilience)',
        goals: ['Conventional deadlift from floor', 'Rotational medicine ball throws'],
        stopThreshold: { maxPain: 4 }
      }
    ],
    stages: [
      {
        id: 's1',
        position: 1,
        name: 'Bodyweight Glute Bridge (3 x 15)',
        confirmed_at: null,
        criteria: ['Full hip extension with zero lumbar pinch']
      },
      {
        id: 's2',
        position: 2,
        name: 'Trap Bar Deadlift (High Handles, 50kg)',
        confirmed_at: null,
        criteria: ['Pain <= 2/10 next morning']
      },
      {
        id: 's3',
        position: 3,
        name: 'Conventional Deadlift from Floor',
        confirmed_at: null,
        criteria: ['Symptom-free spine for 3 consecutive weeks']
      }
    ],
    criteria: [
      { id: 'c1', label: 'Morning flexion stiffness resolves within 15 minutes', completed: false },
      { id: 'c2', label: 'Hardstyle RKC plank tolerance (3 x 30s) without dip', completed: false },
      {
        id: 'c3',
        label: 'Pain-free standing hip hinge to 90 degrees with hands on hips',
        completed: false
      }
    ]
  },
  {
    id: 'proto-ankle-1',
    area: 'ankle_r',
    matchKeywords: ['ankle', 'achilles', 'shin', 'foot'],
    areaName: 'Ankle & Achilles',
    title: 'Lateral Ankle Sprain & Proprioception Progression',
    clinicalSource: 'Garrick & Requa (2017) Lateral Ankle Functional Progression',
    phases: [
      {
        id: 'p1',
        position: 1,
        name: 'Protect (Early Motion & Edema Control)',
        goals: ['Ankle alphabet', 'Isometric eversion holds against towel'],
        stopThreshold: { maxPain: 2 }
      },
      {
        id: 'p2',
        position: 2,
        name: 'Mobilise (Closed Chain Dorsiflexion & Balance)',
        goals: ['Knee-to-wall lunge stretches', 'Single-leg balance on firm surface (30s)'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p3',
        position: 3,
        name: 'Strengthen (Eccentric Gastrocnemius / Soleus)',
        goals: ['Banded heel raises over step', 'Controlled lateral step-downs'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p4',
        position: 4,
        name: 'Return (Multi-Planar Agility & Deceleration)',
        goals: ['Line hops and reactive lateral shuffle', 'Return to sprint deceleration'],
        stopThreshold: { maxPain: 4 }
      }
    ],
    stages: [
      {
        id: 's1',
        position: 1,
        name: 'Single-Leg Stance 30s without wobble',
        confirmed_at: null,
        criteria: ['Equal stability on injured vs sound limb']
      },
      {
        id: 's2',
        position: 2,
        name: 'Controlled Heel Drops on Step',
        confirmed_at: null,
        criteria: ['Zero morning stiffness']
      },
      {
        id: 's3',
        position: 3,
        name: 'Forward Jogging & Agility Ladder',
        confirmed_at: null,
        criteria: ['Pain <= 1/10 post session']
      }
    ],
    criteria: [
      { id: 'c1', label: 'Full weight-bearing gait without visible limp', completed: false },
      { id: 'c2', label: 'Closed kinetic chain dorsiflexion lunge test > 10cm', completed: false },
      { id: 'c3', label: 'Single-leg hop test tolerance (10 consecutive hops)', completed: false }
    ]
  },
  {
    id: 'proto-hip-1',
    area: 'hip_r',
    matchKeywords: ['hip', 'groin', 'adductor', 'piriformis'],
    areaName: 'Hip & Groin',
    title: 'Hip Impingement (FAI) & Adductor Remodeling Protocol',
    clinicalSource: 'Kemp et al. (2020) Hip Pain Rehabilitation Framework',
    phases: [
      {
        id: 'p1',
        position: 1,
        name: 'Protect (Joint Decompression & Calming)',
        goals: ['Supine hip fall-outs', 'Isometric groin squeeze (pillow, 5 x 10s)'],
        stopThreshold: { maxPain: 2 }
      },
      {
        id: 'p2',
        position: 2,
        name: 'Mobilise (Glute Medius & Core Activation)',
        goals: ['Side-lying clamshells with band', 'Short lever Copenhagen plank holds'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p3',
        position: 3,
        name: 'Strengthen (Progressive Adductor & Hip Loading)',
        goals: ['Goblet box squat (neutral hip angle)', 'Long lever Copenhagen planks'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p4',
        position: 4,
        name: 'Return (Multi-Directional Speed & Cutting)',
        goals: ['Lateral skater hops with stick', 'Unrestricted change-of-direction drills'],
        stopThreshold: { maxPain: 4 }
      }
    ],
    stages: [
      {
        id: 's1',
        position: 1,
        name: 'Short Lever Copenhagen Plank (3 x 15s)',
        confirmed_at: null,
        criteria: ['Pain <= 2/10 at adductor insertion']
      },
      {
        id: 's2',
        position: 2,
        name: 'Neutral Stance Box Squat to Parallel',
        confirmed_at: null,
        criteria: ['Zero anterior hip pinch at bottom']
      },
      {
        id: 's3',
        position: 3,
        name: 'Full Range Lateral Lunges',
        confirmed_at: null,
        criteria: ['Pain-free for 14 consecutive days']
      }
    ],
    criteria: [
      { id: 'c1', label: 'Pain-free seated figure-4 stretch for 30 seconds', completed: false },
      {
        id: 'c2',
        label: 'Isometric adductor squeeze tolerance at 45° hip flexion',
        completed: false
      },
      { id: 'c3', label: 'Bilateral symmetrical hip internal rotation in prone', completed: false }
    ]
  },
  {
    id: 'proto-cervical-1',
    area: 'cervical',
    matchKeywords: ['cervical', 'neck'],
    areaName: 'Cervical Spine (Neck)',
    title: 'Deep Cervical Flexor Motor Control & Scapulothoracic Flow',
    clinicalSource: 'Jull et al. (2008) Cervical Spine Motor Control Evidence',
    phases: [
      {
        id: 'p1',
        position: 1,
        name: 'Protect (Postural Unloading & Craniocervical Nod)',
        goals: ['Supine deep neck flexor chin tucks', 'Thoracic roller extensions'],
        stopThreshold: { maxPain: 2 }
      },
      {
        id: 'p2',
        position: 2,
        name: 'Mobilise (Scapulothoracic Endurance)',
        goals: ['Prone cobra holds (3 x 15s)', 'Seated band rows to lower sternum'],
        stopThreshold: { maxPain: 2 }
      },
      {
        id: 'p3',
        position: 3,
        name: 'Strengthen (Axial & Rotational Stability)',
        goals: ['Quadruped chin tucks with arm reach', 'Farmer carries (scapular setting)'],
        stopThreshold: { maxPain: 3 }
      },
      {
        id: 'p4',
        position: 4,
        name: 'Return (Dynamic Neck Impact & Contact Tolerance)',
        goals: [
          'Multi-directional cervical isometric pushes',
          'Full unrestricted functional loading'
        ],
        stopThreshold: { maxPain: 3 }
      }
    ],
    stages: [
      {
        id: 's1',
        position: 1,
        name: 'Deep Neck Flexor Endurance (3 x 20s)',
        confirmed_at: null,
        criteria: ['No superficial sternocleidomastoid cramping']
      },
      {
        id: 's2',
        position: 2,
        name: 'Prone Y-T-W Scapular Series',
        confirmed_at: null,
        criteria: ['Pain-free cervical spine during whole sequence']
      },
      {
        id: 's3',
        position: 3,
        name: 'Full Overhead Reach without Neck Compensation',
        confirmed_at: null,
        criteria: ['Symptom-free for 3 consecutive weeks']
      }
    ],
    criteria: [
      {
        id: 'c1',
        label: 'Pain-free active cervical rotation > 70 degrees bilaterally',
        completed: false
      },
      { id: 'c2', label: 'Supine craniocervical flexion test passed at 26 mmHg', completed: false },
      { id: 'c3', label: 'Zero morning stiffness in upper cervical spine', completed: false }
    ]
  }
];
