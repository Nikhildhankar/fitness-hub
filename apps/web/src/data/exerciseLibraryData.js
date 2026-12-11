/**
 * Comprehensive Exercise Library (150+ Clinical Movements)
 * Covers all movement patterns, equipment, and anatomical regions.
 * Features clinical safety evaluation with 5 distinct status badges:
 * - 'allow': Safe to perform without restriction (Green)
 * - 'modify': Technique or grip or equipment modification recommended (Amber)
 * - 'warn': Caution, limit submaximal loads / RPE <= 7 (Orange)
 * - 'block': Strictly prohibited / skipped due to injury risk (Red)
 * - 'review_required': High severity or red flag requiring physio review (Purple)
 */

export const COMPREHENSIVE_EXERCISES = [
  // --- CHEST / HORIZONTAL PUSH (20 Movements) ---
  {
    id: 'ex-bench-barbell',
    name: 'Barbell Flat Bench Press',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Barbell',
    muscles: ['Pectoralis Major', 'Anterior Deltoid', 'Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'wrist_hand_r', 'wrist_hand_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup:
        'Eyes under barbell, 5 points of contact (head, upper back, glutes, both feet flat). Retract shoulder blades.',
      execution:
        'Lower bar to mid-sternum with 45-degree elbow tuck. Touch chest softly, press up and slightly back.',
      mistake: 'Flaring elbows to 90 degrees or bouncing the bar off the ribcage.'
    },
    regression: 'Dumbbell Floor Press',
    progression: 'Pause Bench Press (2s at chest)'
  },
  {
    id: 'ex-bench-db-incline',
    name: 'Incline Dumbbell Press (30°)',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Dumbbells',
    muscles: ['Clavicular Pectoralis', 'Anterior Deltoid', 'Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Bench set to 30 degrees. Retract scaps, keep dumbbells tilted inward at 45 degrees.',
      execution:
        'Lower under control until thumbs reach clavicle level, drive upward converging slightly at top without clanking dumbbells.',
      mistake: 'Setting bench too steep (>45°), turning the movement into a shoulder press.'
    },
    regression: 'Incline Push-Up on Bar',
    progression: 'Alternating Incline DB Press'
  },
  {
    id: 'ex-bench-db-flat',
    name: 'Flat Dumbbell Bench Press',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Dumbbells',
    muscles: ['Pectoralis Major', 'Anterior Deltoid', 'Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Plant feet, squeeze shoulder blades into bench, dumbbells neutral on chest.',
      execution:
        'Press dumbbells up in a slight arc, squeezing chest at top. Lower slowly with elbows at 45 degrees.',
      mistake: 'Allowing elbows to flare straight out sideways.'
    },
    regression: 'Dumbbell Floor Press',
    progression: 'Single-Arm Dumbbell Flat Bench Press'
  },
  {
    id: 'ex-chest-db-floor',
    name: 'Dumbbell Floor Press (Shoulder Sparing)',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Dumbbells',
    muscles: ['Pectoralis Major', 'Triceps Brachii', 'Anterior Deltoid'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Lie flat on floor with knees bent, feet flat. Dumbbells held above chest.',
      execution:
        'Lower until triceps rest gently on the floor. Pause 1 second to eliminate stretch reflex, then press up.',
      mistake: 'Slamming elbows into the floor.'
    },
    regression: 'Kneeling Push-Up',
    progression: 'Flat Dumbbell Bench Press'
  },
  {
    id: 'ex-pushup-standard',
    name: 'Standard Push-Up',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Bodyweight',
    muscles: ['Pectoralis Major', 'Triceps', 'Core / Serratus Anterior'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup:
        'Hands slightly wider than shoulder-width, plank position, glutes and abs braced tight.',
      execution:
        'Lower body as a single rigid board until chest hovers 1 inch off floor. Press back up actively protracting shoulder blades at top.',
      mistake: 'Sagging hips or leading with the chin.'
    },
    regression: 'Hands-Elevated Box Push-Up',
    progression: 'Deficit Push-Up or Ring Push-Up'
  },
  {
    id: 'ex-chest-incline-pushup',
    name: 'Hands-Elevated Incline Push-Up',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Bodyweight',
    muscles: ['Lower Pectoralis', 'Triceps', 'Core'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Place hands on a bench or sturdy bar at hip height.',
      execution: 'Keep straight body line, lower sternum to bench, press back up.',
      mistake: 'Bending at the hips.'
    },
    regression: 'Wall Push-Up',
    progression: 'Standard Floor Push-Up'
  },
  {
    id: 'ex-chest-deficit-pushup',
    name: 'Deficit Push-Up on Handles',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Bodyweight',
    muscles: ['Pectoralis Major (Deep Stretch)', 'Triceps', 'Serratus'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Grip push-up bars or parallettes elevated 3-4 inches off floor.',
      execution: 'Lower chest below hand level for a full pain-free pec stretch, drive back up.',
      mistake: 'Dropping into pain if anterior shoulder capsule is stiff.'
    },
    regression: 'Standard Push-Up',
    progression: 'Weighted Deficit Push-Up'
  },
  {
    id: 'ex-chest-ring-pushup',
    name: 'Gymnastic Ring Push-Up',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Bodyweight',
    muscles: ['Pectoralis Major', 'Rotator Cuff', 'Serratus Anterior'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Adjust rings 6 inches off ground. Brace core, turn rings slightly outward at top.',
      execution:
        'Lower under full control as rings stabilize, drive up and turn rings inward for peak pec contraction.',
      mistake: 'Allowing rings to shake violently without stabilizing.'
    },
    regression: 'Standard Push-Up',
    progression: 'Feet-Elevated Ring Push-Up'
  },
  {
    id: 'ex-chest-dips',
    name: 'Parallel Bar Dips',
    category: 'Chest',
    pattern: 'Vertical / Horizontal Push',
    equipment: 'Bodyweight',
    muscles: ['Lower Pectoralis', 'Triceps', 'Anterior Deltoid'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Grip parallel bars, arms locked out, slight forward torso lean to target chest.',
      execution:
        'Lower body until upper arm is parallel to floor (90° elbow bend). Drive through palms to return.',
      mistake: 'Going too deep with excessive anterior shoulder dump.'
    },
    regression: 'Band-Assisted Dip',
    progression: 'Weighted Dip'
  },
  {
    id: 'ex-chest-cable-crossover',
    name: 'Standing Cable Flye / Crossover',
    category: 'Chest',
    pattern: 'Horizontal Push / Adduction',
    equipment: 'Cable',
    muscles: ['Pectoralis Major (Sternal & Clavicular)'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Staggered stance for balance, slight elbow bend locked throughout.',
      execution:
        'Bring hands together in a wide hugging arc, squeeze pecs hard for 1 second at full contraction.',
      mistake: 'Turning the flye into a pressing motion.'
    },
    regression: 'Resistance Band Chest Flye',
    progression: 'Low-to-High Cable Crossover'
  },
  {
    id: 'ex-chest-high-to-low-cable',
    name: 'High-to-Low Cable Flye',
    category: 'Chest',
    pattern: 'Horizontal Push / Adduction',
    equipment: 'Cable',
    muscles: ['Lower Pectoralis Major', 'Anterior Deltoid'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Set pulleys above head height. Step forward into split stance.',
      execution: 'Draw handles down and forward toward hip level, crossing slightly at finish.',
      mistake: 'Using momentum or swinging the torso.'
    },
    regression: 'Resistance Band High-to-Low Flye',
    progression: 'Controlled Eccentric High-to-Low Flye'
  },
  {
    id: 'ex-chest-close-grip-bench',
    name: 'Close-Grip Barbell Bench Press',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Barbell',
    muscles: ['Triceps Brachii', 'Pectoralis Major', 'Anterior Deltoid'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'wrist_hand_r', 'wrist_hand_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Grip shoulder-width apart (not touching hands). Retract scapulae.',
      execution: 'Tuck elbows close to ribs on descent, touch lower sternum, press locked out.',
      mistake: 'Grip narrower than shoulder-width, creating severe wrist shear.'
    },
    regression: 'Close-Grip Push-Up',
    progression: 'Pause Close-Grip Bench Press'
  },
  {
    id: 'ex-chest-decline-barbell',
    name: 'Decline Barbell Bench Press',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Barbell',
    muscles: ['Sternal Pectoralis Major', 'Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Secure legs under decline bench rollers, lie back, grip bar evenly.',
      execution: 'Lower bar to lower chest line with tucked elbows, drive upward smoothly.',
      mistake: 'Lifting head off bench during press.'
    },
    regression: 'Decline Push-Up',
    progression: 'Decline Dumbbell Press'
  },
  {
    id: 'ex-chest-machine-press',
    name: 'Seated Machine Chest Press (Converging)',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Machine',
    muscles: ['Pectoralis Major', 'Anterior Deltoid', 'Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Adjust seat so handles align with mid-chest. Plant feet firmly.',
      execution: 'Press forward smoothly without letting shoulders round forward at lockout.',
      mistake: 'Setting seat too low, causing high shoulder elevation.'
    },
    regression: 'Push-Up on Knees',
    progression: 'Barbell Flat Bench Press'
  },
  {
    id: 'ex-chest-pec-deck',
    name: 'Machine Pec Deck Flye',
    category: 'Chest',
    pattern: 'Adduction',
    equipment: 'Machine',
    muscles: ['Pectoralis Major (Isolation)'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Adjust seat so elbows are slightly below shoulder height. Forearms flat on pads.',
      execution: 'Bring pads together across chest, hold contraction for 1 count, control return.',
      mistake: 'Letting weight stack slam or over-stretching past active pec control.'
    },
    regression: 'Banded Pec Flye',
    progression: 'Cable Flye'
  },
  {
    id: 'ex-chest-landmine-press',
    name: 'Half-Kneeling Landmine Press',
    category: 'Chest',
    pattern: 'Incline Push',
    equipment: 'Barbell',
    muscles: ['Upper Chest', 'Anterior Deltoid', 'Serratus Anterior', 'Core'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup:
        'Half-kneeling on floor (knee down on working side). Hold barbell collar at shoulder height.',
      execution:
        'Press up and forward along the barbell arc, reaching smoothly with the shoulder blade at lockout.',
      mistake: 'Hyperextending the lower back instead of pressing with the shoulder.'
    },
    regression: 'Incline DB Press',
    progression: 'Standing Landmine Press'
  },
  {
    id: 'ex-chest-svend-press',
    name: 'Standing Plate Svend Press',
    category: 'Chest',
    pattern: 'Adduction / Isometric',
    equipment: 'Weight Plate',
    muscles: ['Pectoralis Major (Inner / Sternal)'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Clamp two 5kg plates between palms at chest level with open fingers.',
      execution:
        'Squeeze plates together maximally while pressing arms straight out, hold 2s, pull back.',
      mistake: 'Gripping the plate rims with fingers rather than squeezing with palms.'
    },
    regression: 'Isometric Palm Press',
    progression: 'Dumbbell Hex Press'
  },
  {
    id: 'ex-chest-band-pushup',
    name: 'Band-Resisted Floor Push-Up',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Resistance Band',
    muscles: ['Pectoralis Major', 'Triceps', 'Core'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Loop resistance band across upper back and hold ends under palms.',
      execution:
        'Lower to floor against slack, drive explosively through lockout against peak band resistance.',
      mistake: 'Letting band snap hips out of neutral.'
    },
    regression: 'Standard Push-Up',
    progression: 'Weighted Plate Push-Up'
  },
  {
    id: 'ex-chest-db-hex-press',
    name: 'Dumbbell Hex Press',
    category: 'Chest',
    pattern: 'Horizontal Push',
    equipment: 'Dumbbells',
    muscles: ['Pectoralis Major (Inner Squeeze)', 'Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Lie on flat bench. Press two hex dumbbells together above chest.',
      execution:
        'Keep dumbbells squeezed together forcefully while lowering to chest and pressing back up.',
      mistake: 'Letting dumbbells separate during the movement.'
    },
    regression: 'Floor Hex Press',
    progression: 'Incline Hex Press'
  },
  {
    id: 'ex-chest-incline-cable-flye',
    name: 'Incline Bench Cable Flye',
    category: 'Chest',
    pattern: 'Horizontal Push / Adduction',
    equipment: 'Cable',
    muscles: ['Clavicular Pectoralis', 'Anterior Deltoid'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Place 30° incline bench between low pulleys. Hold stirrups with soft elbow bend.',
      execution: 'Flye cables upward in wide arc until hands meet above upper chest.',
      mistake: 'Bending elbows into a press.'
    },
    regression: 'Incline DB Flye',
    progression: 'Standing Low-to-High Cable Crossover'
  },

  // --- BACK / VERTICAL & HORIZONTAL PULL (25 Movements) ---
  {
    id: 'ex-pullup-standard',
    name: 'Standard Pull-Up (Overhand)',
    category: 'Back',
    pattern: 'Vertical Pull',
    equipment: 'Bodyweight',
    muscles: ['Latissimus Dorsi', 'Teres Major', 'Lower Trapezius', 'Biceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup:
        'Overhand grip slightly wider than shoulders. Hollow body position, engage lats from dead hang.',
      execution:
        'Depress and retract scapulae, drive elbows straight down toward ribs until chin clears bar. Lower under 3-second control.',
      mistake: 'Kicking legs or kipping to bypass strict lat engagement.'
    },
    regression: 'Band-Assisted Pull-Up or Lat Pulldown',
    progression: 'Weighted Pull-Up'
  },
  {
    id: 'ex-chinup-standard',
    name: 'Chin-Up (Supinated Grip)',
    category: 'Back',
    pattern: 'Vertical Pull',
    equipment: 'Bodyweight',
    muscles: ['Latissimus Dorsi', 'Biceps Brachii', 'Brachialis'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Underhand (palms facing you) shoulder-width grip. Full dead hang.',
      execution: 'Pull chest toward bar, emphasizing bicep and lat contraction. Lower fully.',
      mistake: 'Half-reps or dropping out of eccentric control.'
    },
    regression: 'Band-Assisted Chin-Up',
    progression: 'Weighted Chin-Up'
  },
  {
    id: 'ex-lat-pulldown',
    name: 'Lat Pulldown (Wide Grip)',
    category: 'Back',
    pattern: 'Vertical Pull',
    equipment: 'Cable',
    muscles: ['Latissimus Dorsi', 'Teres Major', 'Rhomboids'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Thighs wedged securely under pads, slight 10-degree torso lean, proud chest.',
      execution:
        'Pull bar smoothly to upper clavicle by driving elbows down and back. Control the return to full overhead stretch.',
      mistake: 'Excessive backward rocking using momentum.'
    },
    regression: 'Band Pulldown',
    progression: 'Overhand Pull-Up'
  },
  {
    id: 'ex-lat-pulldown-neutral',
    name: 'Neutral-Grip Lat Pulldown (V-Bar)',
    category: 'Back',
    pattern: 'Vertical Pull',
    equipment: 'Cable',
    muscles: ['Latissimus Dorsi', 'Brachialis', 'Lower Traps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Attach V-bar or close neutral grip. Sit tall with chest lifted.',
      execution: 'Pull V-bar to top of chest, keeping elbows tight to sides. Squeeze lats hard.',
      mistake: 'Leaning back 45 degrees into a row angle.'
    },
    regression: 'Single-Arm Cable Pulldown',
    progression: 'Neutral-Grip Pull-Up'
  },
  {
    id: 'ex-chest-supported-row',
    name: 'Chest-Supported Dumbbell Row',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Dumbbells',
    muscles: ['Rhomboids', 'Middle & Lower Trapezius', 'Latissimus Dorsi', 'Rear Delts'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup:
        'Set incline bench to 30–45 degrees. Lie prone with sternum resting against pad, arms hanging.',
      execution:
        'Row dumbbells back toward hips, squeezing scaps together for 1 full second at peak. Zero spinal strain.',
      mistake: 'Lifting chest off the pad to cheat load.'
    },
    regression: 'Seated Cable Row',
    progression: 'Meadows Row'
  },
  {
    id: 'ex-barbell-bent-row',
    name: 'Barbell Bent-Over Row',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Barbell',
    muscles: ['Latissimus Dorsi', 'Rhomboids', 'Trapezius', 'Erector Spinae'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Hinge hips back to 45 degrees, flat back, bar hanging below knees.',
      execution:
        'Pull bar toward lower ribcage, driving elbows past back. Lower under control without losing lumbar arch.',
      mistake: 'Standing upright and turning row into a shrug.'
    },
    regression: 'Chest-Supported Row',
    progression: 'Pendlay Row'
  },
  {
    id: 'ex-seated-cable-row',
    name: 'Seated Cable Row (Close Neutral)',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Cable',
    muscles: ['Middle Trapezius', 'Rhomboids', 'Latissimus Dorsi'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Feet on footplates with slight knee bend, spine neutral and upright.',
      execution:
        'Pull handle into abdomen, retracting scaps. Let scaps protract forward under control on return.',
      mistake: 'Hyperextending spine backward on every rep.'
    },
    regression: 'Single-Arm Cable Row',
    progression: 'Barbell Bent Row'
  },
  {
    id: 'ex-seated-cable-row-chest',
    name: 'Seated Cable Row (Wide Overhand)',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Cable',
    muscles: ['Rear Deltoid', 'Rhomboids', 'Middle Traps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Attach lat bar, overhand grip 1.5x shoulder width.',
      execution:
        'Row bar high to sternum with elbows flared out at 60 degrees, pinching upper back.',
      mistake: 'Shrugging shoulders up toward ears.'
    },
    regression: 'Face Pull',
    progression: 'Barbell Pendlay Row'
  },
  {
    id: 'ex-single-arm-db-row',
    name: 'One-Arm Dumbbell Row with Bench Support',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Dumbbells',
    muscles: ['Latissimus Dorsi', 'Rhomboids', 'Biceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Place opposite knee and hand on flat bench. Torso parallel to floor.',
      execution: 'Row dumbbell in a slight J-curve toward hip crease. Lower to full stretch.',
      mistake: 'Rotating torso open to hoist the dumbbell.'
    },
    regression: 'Single-Arm Cable Row',
    progression: 'Kroc Row'
  },
  {
    id: 'ex-back-tbar-row',
    name: 'Chest-Supported T-Bar Row',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Machine',
    muscles: ['Latissimus Dorsi', 'Middle Trapezius', 'Rhomboids'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Lie against machine chest pad, feet flat. Grip neutral handles.',
      execution: 'Pull elbows back forcefully, squeezing shoulder blades together at top.',
      mistake: 'Using lower back hyperextension.'
    },
    regression: 'Seated Cable Row',
    progression: 'Free-Weight Barbell Row'
  },
  {
    id: 'ex-back-seal-row',
    name: 'Prone Dumbbell Seal Row',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Dumbbells',
    muscles: ['Rhomboids', 'Mid Trapezius', 'Rear Delts (Strict Zero Momentum)'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Lie face down on elevated flat bench. Dumbbells on floor under shoulders.',
      execution: 'Pull dumbbells straight up until elbows pass bench line. Pause 1s, lower slowly.',
      mistake: 'Moving legs or trying to bounce.'
    },
    regression: 'Incline Chest-Supported Row',
    progression: 'Barbell Seal Row'
  },
  {
    id: 'ex-back-meadows-row',
    name: 'Landmine Meadows Row',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Barbell',
    muscles: ['Lower Latissimus Dorsi', 'Rear Delts', 'Teres Major'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'lumbar_spine'],
    cues: {
      setup:
        'Stand perpendicular to landmine bar in staggered stance. Grip barbell collar with overhand strap.',
      execution:
        'Row elbow up and back in a sweeping arc, focusing exclusively on outer lat stretch.',
      mistake: 'Standing too tall.'
    },
    regression: 'One-Arm DB Row',
    progression: 'Meadows Row with 2s Pause'
  },
  {
    id: 'ex-back-inverted-row',
    name: 'Inverted Horizontal Bodyweight Row',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Bodyweight',
    muscles: ['Rhomboids', 'Lats', 'Core / Posterior Chain'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Smith machine or barbell set at waist height. Hang underneath with heels on floor.',
      execution: 'Pull chest to bar while keeping body rigid as a plank. Lower under control.',
      mistake: 'Piking hips.'
    },
    regression: 'Bar elevated to chest height',
    progression: 'Feet-Elevated Inverted Row'
  },
  {
    id: 'ex-back-straight-arm-pulldown',
    name: 'Straight-Arm Cable Lat Pulldown',
    category: 'Back',
    pattern: 'Vertical / Lat Sweep',
    equipment: 'Cable',
    muscles: ['Latissimus Dorsi (Isolation)', 'Teres Major', 'Core'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Stand facing high pulley with rope or bar. Soft elbow bend locked in place.',
      execution:
        'Hinge slightly at hips, sweep arms down in a smooth arc to thighs using only lats.',
      mistake: 'Bending elbows and turning movement into a tricep pushdown.'
    },
    regression: 'Banded Lat Sweep',
    progression: 'Dumbbell Pullover'
  },
  {
    id: 'ex-back-db-pullover',
    name: 'Dumbbell Lat Pullover across Bench',
    category: 'Back',
    pattern: 'Lat Extension',
    equipment: 'Dumbbells',
    muscles: ['Latissimus Dorsi', 'Serratus Anterior', 'Long Head Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Upper back across flat bench, hips slightly dipped. Cup dumbbell with both palms.',
      execution:
        'Lower dumbbell behind head keeping slight elbow bend until full lat stretch, pull back over chest.',
      mistake: 'Over-extending shoulders beyond pain-free mobility.'
    },
    regression: 'Straight-Arm Cable Pulldown',
    progression: 'Barbell Pullover'
  },
  {
    id: 'ex-back-kroc-row',
    name: 'High-Rep Kroc Dumbbell Row',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Dumbbells',
    muscles: ['Upper Back', 'Lats', 'Grip / Forearms'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'lumbar_spine'],
    cues: {
      setup: 'Free hand braced on dumbbell rack. Staggered wide stance.',
      execution:
        'Perform powerful controlled rows for 15-25 reps, emphasizing aggressive stretch and explosive pull.',
      mistake: 'Losing core brace.'
    },
    regression: 'Standard DB Row',
    progression: 'Heavy Kroc Row with Straps'
  },
  {
    id: 'ex-back-rack-pull',
    name: 'Barbell Rack Pull (Below Knee)',
    category: 'Back',
    pattern: 'Hinge / Upper Back',
    equipment: 'Barbell',
    muscles: ['Trapezius', 'Rhomboids', 'Erector Spinae', 'Glutes'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Set safety pins so bar rests just below kneecaps. Feet hip-width.',
      execution:
        'Engage lats, wedge hips in, drive floor away to stand tall without hyperextending back.',
      mistake: 'Shrugging shoulders at top or leaning backward.'
    },
    regression: 'Trap Bar Deadlift',
    progression: 'Conventional Floor Deadlift'
  },
  {
    id: 'ex-back-single-cable-pulldown',
    name: 'Half-Kneeling Single-Arm Cable Pulldown',
    category: 'Back',
    pattern: 'Vertical Pull',
    equipment: 'Cable',
    muscles: ['Latissimus Dorsi (Unilateral)', 'Obliques'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Half-kneel in front of high cable. Palm facing inward.',
      execution:
        'Drive elbow straight down into pocket, rotating palm toward you at bottom. Control return to full stretch.',
      mistake: 'Side-bending torso to cheat range.'
    },
    regression: 'Two-Arm Cable Pulldown',
    progression: 'Single-Arm Pull-Up'
  },
  {
    id: 'ex-back-face-pull',
    name: 'Cable Face Pull with External Rotation',
    category: 'Back',
    pattern: 'Horizontal Pull / Rotator Cuff',
    equipment: 'Cable',
    muscles: ['Rear Deltoids', 'Infraspinatus', 'Teres Minor', 'Rhomboids'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'cervical_spine'],
    cues: {
      setup: 'Rope attachment at eye level. Thumbs backward on rope ends.',
      execution:
        'Pull rope toward forehead, separating hands while rotating thumbs backward. Hold 2s contraction.',
      mistake: 'Pulling downward to chest or thrusting neck forward.'
    },
    regression: 'Band Pull-Apart',
    progression: 'Trap-3 Raise'
  },
  {
    id: 'ex-back-pendlay-row',
    name: 'Barbell Pendlay Row (Dead Stop)',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Barbell',
    muscles: ['Upper Back', 'Lats', 'Explosive Posterior Chain'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Torso strictly parallel to floor on every rep. Bar starts on floor dead stop.',
      execution:
        'Explosively pull bar to lower chest without rising at hips, return bar dead to floor.',
      mistake: 'Using leg drive to stand up.'
    },
    regression: 'Chest-Supported Row',
    progression: 'Weighted Deficit Pendlay Row'
  },
  {
    id: 'ex-back-neutral-pullup',
    name: 'Neutral-Grip Pull-Up (Parallel Handles)',
    category: 'Back',
    pattern: 'Vertical Pull',
    equipment: 'Bodyweight',
    muscles: ['Latissimus Dorsi', 'Brachialis', 'Lower Traps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Palms facing each other on parallel bars. Full dead hang.',
      execution: 'Drive elbows down, pull chest to height of handles, control eccentric.',
      mistake: 'Swinging knees up.'
    },
    regression: 'Band-Assisted Neutral Pull-Up',
    progression: 'Weighted Neutral Pull-Up'
  },
  {
    id: 'ex-back-tbar-landmine',
    name: 'Landmine T-Bar Row with V-Handle',
    category: 'Back',
    pattern: 'Horizontal Pull',
    equipment: 'Barbell',
    muscles: ['Middle Traps', 'Lats', 'Rhomboids'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Straddle landmine barbell, slide V-handle under bar collar. Hinge at hips.',
      execution: 'Pull handle into stomach, squeeze shoulder blades together, lower under control.',
      mistake: 'Rounding the lower back.'
    },
    regression: 'Chest-Supported T-Bar',
    progression: 'One-Arm Landmine Row'
  },
  {
    id: 'ex-back-kneeling-lat-sweep',
    name: 'Tall-Kneeling Lat Rope Sweep',
    category: 'Back',
    pattern: 'Lat Sweep / Extension',
    equipment: 'Cable',
    muscles: ['Lats', 'Glutes / Core (Posture)'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Tall-kneeling on mat facing high cable rope. Squeeze glutes.',
      execution: 'Sweep arms back past hips with straight arms, locking ribcage down.',
      mistake: 'Arching back.'
    },
    regression: 'Standing Lat Sweep',
    progression: 'Single-Arm Cable Sweep'
  },
  {
    id: 'ex-back-shrug-barbell',
    name: 'Barbell Upper Trap Shrug',
    category: 'Back',
    pattern: 'Scapular Elevation',
    equipment: 'Barbell',
    muscles: ['Upper Trapezius', 'Levator Scapulae'],
    bodyRegions: ['cervical_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Grip bar shoulder-width, stand tall with shoulders neutral.',
      execution:
        'Elevate shoulder blades straight toward ears, hold 2s peak squeeze, lower completely.',
      mistake: 'Rolling shoulders in circles, causing cervical and rotator cuff grind.'
    },
    regression: 'Dumbbell Shrug',
    progression: 'Behind-the-Back Barbell Shrug'
  },
  {
    id: 'ex-back-scapular-pullup',
    name: 'Scapular Pull-Up (Depression Activation)',
    category: 'Back',
    pattern: 'Scapular Control',
    equipment: 'Bodyweight',
    muscles: ['Lower Trapezius', 'Serratus Anterior', 'Lats'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Dead hang from pull-up bar, arms locked straight throughout.',
      execution:
        'Pull shoulder blades straight down away from ears without bending elbows. Hold 2s, relax.',
      mistake: 'Bending elbows into a mini-pull-up.'
    },
    regression: 'Scapular Pulldown on Lat Machine',
    progression: 'Single-Arm Scapular Hang'
  },

  // --- LEGS: QUAD / KNEE DOMINANT (25 Movements) ---
  {
    id: 'ex-barbell-back-squat',
    name: 'Barbell Back Squat (High Bar)',
    category: 'Legs',
    pattern: 'Squat',
    equipment: 'Barbell',
    muscles: ['Quadriceps', 'Gluteus Maximus', 'Adductors', 'Core'],
    bodyRegions: ['knee_r', 'knee_l', 'lumbar_spine', 'hip_r', 'hip_l'],
    cues: {
      setup:
        'Bar across upper traps, feet shoulder-width, toes turned 15–20° outward. Big belly brace.',
      execution:
        'Break at knees and hips simultaneously, track knees over toes, descend to parallel. Drive floor away.',
      mistake: 'Knees caving inward (valgus collapse) or torso collapsing forward.'
    },
    regression: 'Goblet Squat or Box Squat',
    progression: 'Pause Squat (3s at bottom)'
  },
  {
    id: 'ex-legs-low-bar-squat',
    name: 'Low-Bar Power Back Squat',
    category: 'Legs',
    pattern: 'Squat / Hinge Hybrid',
    equipment: 'Barbell',
    muscles: ['Gluteus Maximus', 'Hamstrings', 'Quadriceps', 'Erector Spinae'],
    bodyRegions: ['lumbar_spine', 'hip_r', 'hip_l', 'knee_r', 'knee_l'],
    cues: {
      setup: 'Rest bar across rear delts. Lean torso slightly forward, wider hip hinge stance.',
      execution:
        'Sit hips back and down, keeping shins more vertical than high bar. Drive through mid-foot.',
      mistake: 'Good-morning squatting with hips shooting up first.'
    },
    regression: 'Box Squat',
    progression: 'Pin Squat'
  },
  {
    id: 'ex-box-squat-neutral',
    name: 'Box Squat (Neutral Stance / Knee-Friendly)',
    category: 'Legs',
    pattern: 'Squat',
    equipment: 'Barbell',
    muscles: ['Gluteus Maximus', 'Hamstrings', 'Quadriceps'],
    bodyRegions: ['knee_r', 'knee_l', 'lumbar_spine'],
    cues: {
      setup: 'Box set at parallel height behind you. Wide stance, shins vertical.',
      execution:
        'Sit back onto box under control, pause 1 second without rocking or deloading spine, drive up.',
      mistake: 'Bouncing aggressively off the box.'
    },
    regression: 'Bodyweight Box Squat',
    progression: 'Free Barbell Back Squat'
  },
  {
    id: 'ex-front-squat',
    name: 'Barbell Front Squat',
    category: 'Legs',
    pattern: 'Squat',
    equipment: 'Barbell',
    muscles: ['Quadriceps (VMO)', 'Upper Back / Thoracic Extensors', 'Core'],
    bodyRegions: ['knee_r', 'knee_l', 'wrist_hand_r', 'wrist_hand_l', 'thoracic_spine'],
    cues: {
      setup: 'Bar resting on anterior deltoid shelf, elbows driven high, chest proud.',
      execution: 'Descend vertically keeping elbows pointing forward. Drive through midfoot.',
      mistake: 'Dropping elbows, causing the bar to roll forward.'
    },
    regression: 'Goblet Squat',
    progression: '1.5 Rep Front Squat'
  },
  {
    id: 'ex-goblet-squat',
    name: 'Kettlebell / DB Goblet Squat',
    category: 'Legs',
    pattern: 'Squat',
    equipment: 'Kettlebell',
    muscles: ['Quadriceps', 'Glutes', 'Core Stabilizers'],
    bodyRegions: ['knee_r', 'knee_l', 'lumbar_spine'],
    cues: {
      setup: 'Hold weight vertically against chest with elbows tucked in. Feet shoulder-width.',
      execution: 'Sink down between knees, elbows tracing inside knees at bottom. Stand tall.',
      mistake: 'Letting weight pull chest forward.'
    },
    regression: 'Bodyweight Air Squat',
    progression: 'Front Squat'
  },
  {
    id: 'ex-bulgarian-split-squat',
    name: 'Bulgarian Split Squat (Rear-Foot Elevated)',
    category: 'Legs',
    pattern: 'Unilateral Squat',
    equipment: 'Dumbbells',
    muscles: ['Quadriceps', 'Gluteus Medius & Maximus', 'Hip Stabilizers'],
    bodyRegions: ['knee_r', 'knee_l', 'hip_r', 'hip_l'],
    cues: {
      setup:
        'Rear foot laces down on bench. Front foot out so front shin remains near-vertical at bottom.',
      execution: 'Lower back knee toward floor under control. Drive through front heel to stand.',
      mistake: 'Placing front foot too close to bench, creating patellar shear.'
    },
    regression: 'Split Squat (Both feet on floor)',
    progression: 'Deficit Bulgarian Split Squat'
  },
  {
    id: 'ex-leg-press-machine',
    name: '45-Degree Leg Press Machine',
    category: 'Legs',
    pattern: 'Leg Press',
    equipment: 'Machine',
    muscles: ['Quadriceps', 'Gluteus Maximus', 'Adductors'],
    bodyRegions: ['knee_r', 'knee_l', 'lumbar_spine'],
    cues: {
      setup: 'Back and sacrum glued to pad. Feet shoulder-width on platform.',
      execution:
        'Lower sled until knees reach 90 degrees without lower back peeling off pad. Press away smoothly.',
      mistake: 'Letting lower back curl (butt wink) at bottom of sled travel.'
    },
    regression: 'Bodyweight Squat',
    progression: 'Single-Leg 45° Leg Press'
  },
  {
    id: 'ex-legs-hack-squat',
    name: '45-Degree Machine Hack Squat',
    category: 'Legs',
    pattern: 'Squat',
    equipment: 'Machine',
    muscles: ['Quadriceps (Vastus Medialis)', 'Glutes'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'Shoulders under pads, back flat against sled, feet middle of platform.',
      execution:
        'Descend to 90 degrees with knees tracking over toes, press through heels without locking knees forcefully.',
      mistake: 'Feet placed too low on platform, driving excessive shear into patellar tendon.'
    },
    regression: 'Leg Press',
    progression: 'Pause Hack Squat'
  },
  {
    id: 'ex-legs-belt-squat',
    name: 'Belt Squat (Zero Spinal Axial Load)',
    category: 'Legs',
    pattern: 'Squat',
    equipment: 'Machine',
    muscles: ['Quadriceps', 'Gluteus Maximus'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup:
        'Attach belt around hips. Stand on platforms with cable between legs. Spine is axially unloaded.',
      execution: 'Squat down naturally, holding machine handles lightly for balance. Drive up.',
      mistake: 'Leaning excessively on handles.'
    },
    regression: 'Goblet Squat',
    progression: 'Heavy Belt Squat'
  },
  {
    id: 'ex-legs-sissy-squat',
    name: 'Bodyweight Sissy Squat to Bench',
    category: 'Legs',
    pattern: 'Quad Isolation / Knee Flexion',
    equipment: 'Bodyweight',
    muscles: ['Rectus Femoris (Quad Peak)', 'Patellar Tendon'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'Hold a sturdy post for balance. Rise up on toes.',
      execution:
        'Lean torso back while pushing knees forward and down toward floor. Return smoothly.',
      mistake: 'Performing with acute patellar tendinitis (severe contraindicated shear).'
    },
    regression: 'Spanish Squat',
    progression: 'Weighted Sissy Squat'
  },
  {
    id: 'ex-legs-spanish-squat',
    name: 'Spanish Squat (Patellar Tendon Sparing)',
    category: 'Legs',
    pattern: 'Squat Isometric',
    equipment: 'Resistance Band',
    muscles: ['Quadriceps (VMO)', 'Patellar Tendon Remodeling'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'Heavy resistance band looped around post and behind both knees below patella.',
      execution:
        'Walk back into band tension. Sit back into squat with vertical shins. Zero patellar pain.',
      mistake: 'Allowing knees to travel forward over toes.'
    },
    regression: 'Wall Sit with Band',
    progression: 'Weighted Spanish Squat'
  },
  {
    id: 'ex-legs-wall-sit-iso',
    name: 'Wall Sit Isometric Hold (45s)',
    category: 'Legs',
    pattern: 'Isometric Quad',
    equipment: 'Bodyweight',
    muscles: ['Quadriceps', 'Patellar Tendon (Pain Desensitization)'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup:
        'Back flat against wall, slide down until thighs are parallel to floor, shins vertical.',
      execution: 'Hold position motionless, breathing deeply into belly for prescribed duration.',
      mistake: 'Resting hands on knees.'
    },
    regression: 'Wall Sit at 60 degrees (higher angle)',
    progression: 'Single-Leg Wall Sit'
  },
  {
    id: 'ex-leg-extension',
    name: 'Leg Extension Machine (Controlled Tempo)',
    category: 'Legs',
    pattern: 'Knee Extension Isolation',
    equipment: 'Machine',
    muscles: ['Quadriceps (Rectus Femoris & VMO)'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'Knee joint aligned directly with machine pivot axis. Back flat against pad.',
      execution: 'Extend legs smoothly, hold 1 second at top, lower under 3-second eccentric.',
      mistake: 'Kicking weight up violently or hyperextending knees.'
    },
    regression: 'Straight Leg Raise on Mat',
    progression: 'Single-Leg Extension'
  },
  {
    id: 'ex-legs-walking-lunge',
    name: 'Dumbbell Walking Lunge',
    category: 'Legs',
    pattern: 'Unilateral Dynamic Lunge',
    equipment: 'Dumbbells',
    muscles: ['Quadriceps', 'Gluteus Maximus', 'Calves'],
    bodyRegions: ['knee_r', 'knee_l', 'ankle_r', 'ankle_l'],
    cues: {
      setup: 'Hold dumbbells at sides, stand tall.',
      execution:
        'Step forward into controlled lunge, back knee tapping floor lightly, drive forward through front heel into next step.',
      mistake: 'Letting front knee collapse inward.'
    },
    regression: 'Stationary Reverse Lunge',
    progression: 'Barbell Overhead Walking Lunge'
  },
  {
    id: 'ex-legs-reverse-lunge-barbell',
    name: 'Barbell Reverse Lunge (Knee Conscious)',
    category: 'Legs',
    pattern: 'Unilateral Squat',
    equipment: 'Barbell',
    muscles: ['Glutes', 'Hamstrings', 'Quadriceps'],
    bodyRegions: ['knee_r', 'knee_l', 'lumbar_spine'],
    cues: {
      setup: 'Barbell across upper back. Feet together.',
      execution:
        'Step backward with one leg, sinking back knee to floor while front shin stays vertical. Step forward.',
      mistake: 'Slamming back knee into floor.'
    },
    regression: 'Dumbbell Reverse Lunge',
    progression: 'Deficit Reverse Lunge'
  },
  {
    id: 'ex-legs-step-down-low',
    name: 'Poliquin Step-Down (Heel Tap)',
    category: 'Legs',
    pattern: 'VMO Activation',
    equipment: 'Bodyweight',
    muscles: ['Vastus Medialis Oblique (VMO)', 'Ankle Dorsiflexion'],
    bodyRegions: ['knee_r', 'knee_l', 'ankle_r', 'ankle_l'],
    cues: {
      setup: 'Stand on a 4-inch step or slant board. Working leg supports weight.',
      execution:
        'Push working knee forward over toes under control until opposite heel taps floor softly. Stand up.',
      mistake: 'Pushing off with the tapping foot.'
    },
    regression: 'Flat Floor Heel Tap',
    progression: 'High Box Step-Down'
  },
  {
    id: 'ex-legs-step-up-high',
    name: 'High Box Step-Up with Glute Drive',
    category: 'Legs',
    pattern: 'Unilateral Step',
    equipment: 'Dumbbells',
    muscles: ['Gluteus Maximus', 'Quadriceps'],
    bodyRegions: ['knee_r', 'knee_l', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Place foot flat on box at knee height. Dumbbells at sides.',
      execution: 'Lean slightly forward, drive through box foot without jumping off back foot.',
      mistake: 'Bouncing off the trailing leg.'
    },
    regression: 'Low Box Step-Up',
    progression: 'Barbell Step-Up'
  },
  {
    id: 'ex-legs-cossack-squat',
    name: 'Cossack Lateral Squat',
    category: 'Legs',
    pattern: 'Frontal Plane Squat',
    equipment: 'Bodyweight',
    muscles: ['Adductors', 'Quadriceps', 'Gluteus Medius', 'Hip Mobility'],
    bodyRegions: ['knee_r', 'knee_l', 'hip_r', 'hip_l', 'groin'],
    cues: {
      setup: 'Extra wide stance, toes angled outward.',
      execution:
        'Shift weight to one side, squatting deep on working leg while opposite leg straightens with heel on floor. Return.',
      mistake: 'Lifting working heel off the floor.'
    },
    regression: 'Assisted Cossack (holding post)',
    progression: 'Kettlebell Goblet Cossack Squat'
  },
  {
    id: 'ex-legs-sled-push',
    name: 'Heavy Prowler Sled Push',
    category: 'Legs',
    pattern: 'Locomotion / Concentric Only',
    equipment: 'Sled',
    muscles: ['Quadriceps', 'Calves', 'Glutes (Zero Soreness / Concentric)'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'Grip high handles, arms locked, 45-degree body angle.',
      execution: 'Drive balls of feet into turf with powerful alternating piston strides.',
      mistake: 'Rounding lower back.'
    },
    regression: 'Bodyweight Forward Walk',
    progression: 'Heavy Load Sprint Sled'
  },
  {
    id: 'ex-legs-sled-drag-reverse',
    name: 'Reverse Walking Sled Drag (VMO Rehab Bridge)',
    category: 'Legs',
    pattern: 'Knee Extension / Concentric',
    equipment: 'Sled',
    muscles: ['Vastus Medialis Oblique', 'Patellar Tendon (Bulletproofing)'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'Attach belt around waist facing the sled. Walk backward continuously.',
      execution: 'Extend knee aggressively on every backward step (toe-to-heel contact).',
      mistake: 'Bending over at the waist.'
    },
    regression: 'Backward Walking on Flat Treadmill (Turned Off)',
    progression: 'Heavy Weighted Reverse Sled Drag'
  },
  {
    id: 'ex-legs-single-leg-press',
    name: 'Single-Leg 45° Leg Press',
    category: 'Legs',
    pattern: 'Unilateral Press',
    equipment: 'Machine',
    muscles: ['Quadriceps', 'Glutes (Addressing Imbalances)'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'One foot centered on platform, opposite leg relaxed.',
      execution: 'Lower to 90 degrees, press smoothly through midfoot. Keep hip planted.',
      mistake: 'Twisting pelvis on pad.'
    },
    regression: 'Two-Leg Press',
    progression: 'Pistol Squat'
  },
  {
    id: 'ex-legs-air-squat',
    name: 'Bodyweight Air Squat (Tempo 3-1-1)',
    category: 'Legs',
    pattern: 'Squat',
    equipment: 'Bodyweight',
    muscles: ['Quadriceps', 'Glutes', 'Core'],
    bodyRegions: ['knee_r', 'knee_l', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Feet shoulder-width, arms out for counter-balance.',
      execution: 'Lower for 3 seconds to below parallel, pause 1 second, drive up in 1 second.',
      mistake: 'Rushing reps with sloppy depth.'
    },
    regression: 'Box Squat',
    progression: 'Goblet Squat'
  },
  {
    id: 'ex-legs-curtsy-lunge',
    name: 'Dumbbell Curtsy Lunge',
    category: 'Legs',
    pattern: 'Multi-Planar Lunge',
    equipment: 'Dumbbells',
    muscles: ['Gluteus Medius', 'Quadriceps', 'Hip Abductors'],
    bodyRegions: ['knee_r', 'knee_l', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Stand tall with dumbbells at sides.',
      execution:
        'Step one foot diagonally back behind opposite leg, lowering hips until front thigh is parallel. Return.',
      mistake: 'Twisting front knee excessively.'
    },
    regression: 'Bodyweight Curtsy Lunge',
    progression: 'Deficit Curtsy Lunge'
  },
  {
    id: 'ex-legs-lateral-lunge',
    name: 'Side Lateral Lunge',
    category: 'Legs',
    pattern: 'Frontal Lunge',
    equipment: 'Dumbbells',
    muscles: ['Adductors', 'Gluteus Medius', 'Quadriceps'],
    bodyRegions: ['knee_r', 'knee_l', 'groin'],
    cues: {
      setup: 'Feet together. Step directly out to side with one leg.',
      execution:
        'Hinge hip back and bend lead knee while trailing leg stays straight. Push back to center.',
      mistake: 'Letting lead knee cave inward.'
    },
    regression: 'Bodyweight Side Lunge',
    progression: 'Kettlebell Lateral Lunge'
  },
  {
    id: 'ex-legs-cyclist-squat',
    name: 'Heels-Elevated Cyclist Squat',
    category: 'Legs',
    pattern: 'Quad Bias Squat',
    equipment: 'Dumbbells',
    muscles: ['Vastus Lateralis', 'Vastus Medialis', 'Rectus Femoris'],
    bodyRegions: ['knee_r', 'knee_l'],
    cues: {
      setup: 'Heels propped 2 inches high on wedge, narrow stance (6 inches apart).',
      execution:
        'Descend vertically with upright torso, knees travelling forward over toes. Press up.',
      mistake: 'Leaning torso forward.'
    },
    regression: 'Goblet Squat on Flat Floor',
    progression: 'Barbell Cyclist Squat'
  },

  // --- POSTERIOR CHAIN / HAMSTRINGS & GLUTES (25 Movements) ---
  {
    id: 'ex-deadlift-conventional',
    name: 'Barbell Conventional Deadlift',
    category: 'Back',
    pattern: 'Hinge',
    equipment: 'Barbell',
    muscles: ['Erector Spinae', 'Gluteus Maximus', 'Hamstrings', 'Lats', 'Trapezius'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l', 'hip_r', 'hip_l'],
    cues: {
      setup:
        'Bar over mid-foot, feet hip-width. Hinge down, grip bar, pull slack out until bar clinks.',
      execution:
        'Drive floor away with legs while keeping chest tall. Lock out hips and knees simultaneously.',
      mistake: 'Rounding the lumbar spine or hyperextending backward at lockout.'
    },
    regression: 'Trap Bar Deadlift (High Handle)',
    progression: 'Deficit Deadlift'
  },
  {
    id: 'ex-trapbar-deadlift',
    name: 'High-Handle Trap Bar Deadlift',
    category: 'Back',
    pattern: 'Hinge / Hybrid',
    equipment: 'Barbell',
    muscles: ['Gluteus Maximus', 'Quadriceps', 'Hamstrings', 'Trapezius'],
    bodyRegions: ['lumbar_spine', 'knee_r', 'knee_l'],
    cues: {
      setup: 'Stand inside hex bar, grip high neutral handles, pack lats.',
      execution:
        'Push floor away smoothly. The neutral handles center load directly under center of mass (low shear).',
      mistake: 'Letting knees collapse inward.'
    },
    regression: 'Kettlebell Deadlift from Step',
    progression: 'Low-Handle Trap Bar Deadlift'
  },
  {
    id: 'ex-romanian-deadlift',
    name: 'Barbell Romanian Deadlift (RDL)',
    category: 'Legs',
    pattern: 'Hinge',
    equipment: 'Barbell',
    muscles: ['Hamstrings', 'Gluteus Maximus', 'Erector Spinae'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Unlock knees 10 degrees. Lats engaged, bar in contact with thighs.',
      execution:
        'Push hips backward toward wall behind you until deep hamstring stretch at mid-shin. Squeeze glutes to return.',
      mistake: 'Squatting down or letting the bar drift forward away from shins.'
    },
    regression: 'Dumbbell RDL or Cable Pull-Through',
    progression: 'Single-Leg RDL'
  },
  {
    id: 'ex-romanian-deadlift-db',
    name: 'Dumbbell Romanian Deadlift (RDL)',
    category: 'Legs',
    pattern: 'Hinge',
    equipment: 'Dumbbells',
    muscles: ['Hamstrings', 'Gluteus Maximus', 'Erector Spinae'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Hold dumbbells in front of thighs, soft knees.',
      execution:
        'Push hips back, tracing dumbbells down legs to just below kneecaps. Snap hips forward.',
      mistake: 'Rounding upper back.'
    },
    regression: 'Cable Pull-Through',
    progression: 'Barbell RDL'
  },
  {
    id: 'ex-post-single-leg-rdl',
    name: 'Single-Leg Dumbbell RDL with Reach',
    category: 'Legs',
    pattern: 'Unilateral Hinge',
    equipment: 'Dumbbells',
    muscles: ['Hamstrings', 'Gluteus Medius', 'Ankle Stabilizers'],
    bodyRegions: ['hamstring_r', 'hamstring_l', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Balance on one foot, opposite leg straight behind.',
      execution:
        'Hinge at hip, lowering dumbbell toward standing foot while back leg rises in line with torso. Return.',
      mistake: 'Opening hips sideways.'
    },
    regression: 'Kickstand RDL (B-Stance)',
    progression: 'Two-Dumbbell Single-Leg RDL'
  },
  {
    id: 'ex-post-good-morning',
    name: 'Barbell Good Morning (Hip Hinge Focus)',
    category: 'Legs',
    pattern: 'Hinge',
    equipment: 'Barbell',
    muscles: ['Hamstrings', 'Erector Spinae', 'Glutes'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Barbell rested on upper back. Soft knee bend.',
      execution:
        'Hinge at hips pushing buttocks backward until torso is at 45 degrees. Squeeze hamstrings and glutes to return.',
      mistake: 'Bending spine instead of hinging hips.'
    },
    regression: 'Banded Good Morning',
    progression: 'Seated Good Morning'
  },
  {
    id: 'ex-glute-bridge-barbell',
    name: 'Barbell Glute Bridge (Floor)',
    category: 'Legs',
    pattern: 'Hip Extension',
    equipment: 'Barbell',
    muscles: ['Gluteus Maximus', 'Hamstrings', 'Core'],
    bodyRegions: ['lumbar_spine', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Lie on floor with barbell padded across hips, knees bent 90 degrees.',
      execution:
        'Drive through heels to extend hips toward ceiling, hold glute squeeze for 2s at top. Zero lumbar hyperextension.',
      mistake: 'Arching lower back rather than posterior pelvic tilting with glutes.'
    },
    regression: 'Bodyweight Glute Bridge',
    progression: 'Barbell Hip Thrust (Back on Bench)'
  },
  {
    id: 'ex-post-hip-thrust-barbell',
    name: 'Barbell Hip Thrust (Back on Bench)',
    category: 'Legs',
    pattern: 'Hip Extension',
    equipment: 'Barbell',
    muscles: ['Gluteus Maximus (Peak Contraction)', 'Hamstrings', 'Adductors'],
    bodyRegions: ['lumbar_spine', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Upper back against sturdy bench at shoulder blade line. Barbell padded over hips.',
      execution:
        'Drive through heels to lift hips until thighs and torso form straight line. Chin tucked, gaze forward.',
      mistake: 'Looking up at ceiling and hyperextending lumbar spine.'
    },
    regression: 'Floor Glute Bridge',
    progression: 'Single-Leg Hip Thrust'
  },
  {
    id: 'ex-hamstring-curl-lying',
    name: 'Lying Hamstring Machine Curl',
    category: 'Legs',
    pattern: 'Hamstring Isolation / Knee Flexion',
    equipment: 'Machine',
    muscles: ['Biceps Femoris', 'Semitendinosus', 'Semimembranosus'],
    bodyRegions: ['knee_r', 'knee_l', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Pad resting on Achilles tendon, knees just off bench edge.',
      execution:
        'Curl heels toward glutes smoothly, squeeze for 1 second, control the 3-second descent.',
      mistake: 'Lifting hips off bench during contraction.'
    },
    regression: 'Swiss Ball Leg Curl',
    progression: 'Nordic Hamstring Curl'
  },
  {
    id: 'ex-post-seated-leg-curl',
    name: 'Seated Machine Hamstring Curl',
    category: 'Legs',
    pattern: 'Hamstring Isolation',
    equipment: 'Machine',
    muscles: ['Hamstrings (Lengthened Hip Flexion Position)'],
    bodyRegions: ['hamstring_r', 'hamstring_l', 'knee_r', 'knee_l'],
    cues: {
      setup: 'Sit in machine with thigh pad clamped tight. Back against pad.',
      execution: 'Drive heels down and under seat. Pause at full contraction, control return.',
      mistake: 'Allowing thighs to lift off seat.'
    },
    regression: 'Lying Leg Curl',
    progression: '1.5 Rep Seated Leg Curl'
  },
  {
    id: 'ex-post-nordic-curl',
    name: 'Nordic Hamstring Eccentric Lowering',
    category: 'Legs',
    pattern: 'Eccentric Knee Flexion',
    equipment: 'Bodyweight',
    muscles: ['Biceps Femoris (Eccentric Strain Protection)'],
    bodyRegions: ['hamstring_r', 'hamstring_l', 'knee_r', 'knee_l'],
    cues: {
      setup: 'Kneel on pad with ankles securely locked down under heavy pad.',
      execution:
        'Lower body forward under strict hamstring control as slowly as possible (4-5s), catch with hands on floor.',
      mistake: 'Bending at hips instead of pivoting at knees.'
    },
    regression: 'Band-Assisted Nordic Curl',
    progression: 'Full Nordic Curl (Unassisted concentric)'
  },
  {
    id: 'ex-post-glute-ham-raise',
    name: 'Glute-Ham Developer (GHD) Raise',
    category: 'Legs',
    pattern: 'Hinge / Knee Flexion Hybrid',
    equipment: 'Machine',
    muscles: ['Hamstrings', 'Glutes', 'Erectors', 'Calves'],
    bodyRegions: ['hamstring_r', 'hamstring_l', 'lumbar_spine'],
    cues: {
      setup: 'Knees on pad, feet locked in footplate. Start upright.',
      execution:
        'Lower forward from knees, extend at hips, then pull back up through hamstrings and glutes.',
      mistake: 'Hyperextending spine at top.'
    },
    regression: 'Nordic Curl with Band',
    progression: 'Weighted GHD Raise'
  },
  {
    id: 'ex-post-cable-pull-through',
    name: 'Cable Rope Pull-Through (Spine Sparing Hinge)',
    category: 'Legs',
    pattern: 'Hinge',
    equipment: 'Cable',
    muscles: ['Gluteus Maximus', 'Hamstrings (Low Lumbar Shear)'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Face away from low pulley with rope between legs. Step forward.',
      execution:
        'Hinge hips back toward pulley, then snap hips forward to stand tall, squeezing glutes.',
      mistake: 'Squatting with vertical torso.'
    },
    regression: 'Bodyweight Hinge with Dowel',
    progression: 'Kettlebell Swing'
  },
  {
    id: 'ex-post-back-extension-45',
    name: '45-Degree Hyperextension (Glute/Ham Bias)',
    category: 'Legs',
    pattern: 'Hinge',
    equipment: 'Machine',
    muscles: ['Gluteus Maximus', 'Hamstrings', 'Erector Spinae'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Pad set below hip crease so hips can flex freely. Turn toes slightly out.',
      execution:
        'Round upper back slightly to take lower back out, hinge at hips, squeeze glutes to return.',
      mistake: 'Arching lumbar spine past neutral.'
    },
    regression: 'Bodyweight Floor Superman',
    progression: 'Weighted 45° Back Extension'
  },
  {
    id: 'ex-post-single-leg-glute-bridge',
    name: 'Single-Leg Elevated Glute Bridge',
    category: 'Legs',
    pattern: 'Unilateral Hip Extension',
    equipment: 'Bodyweight',
    muscles: ['Gluteus Maximus', 'Hamstrings', 'Pelvic Stabilizers'],
    bodyRegions: ['lumbar_spine', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Lie on floor. One heel on floor, opposite knee tucked to chest.',
      execution: 'Drive working heel into floor to lift hips. Squeeze glute at top, lower slowly.',
      mistake: 'Letting pelvis tilt sideways.'
    },
    regression: 'Two-Leg Glute Bridge',
    progression: 'Single-Leg Hip Thrust on Bench'
  },
  {
    id: 'ex-post-kettlebell-swing',
    name: 'Hardstyle Kettlebell Hip Hinge Swing',
    category: 'Legs',
    pattern: 'Dynamic Hinge',
    equipment: 'Kettlebell',
    muscles: ['Gluteus Maximus', 'Hamstrings', 'Lats', 'Core'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Kettlebell 1 foot in front. Hinge back, tilt bell toward you.',
      execution:
        'Hike bell between legs, snap hips forward aggressively, float bell to chest height. Never lift with arms.',
      mistake: 'Squatting down and lifting bell with shoulders.'
    },
    regression: 'Cable Pull-Through',
    progression: 'Single-Arm Kettlebell Swing'
  },
  {
    id: 'ex-post-swiss-ball-leg-curl',
    name: 'Swiss Ball Hamstring Leg Curl',
    category: 'Legs',
    pattern: 'Hamstring Knee Flexion / Bridge',
    equipment: 'Bodyweight / Swiss Ball',
    muscles: ['Hamstrings', 'Glutes', 'Core Stabilizers'],
    bodyRegions: ['hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Lie on back with heels dug into top of swiss ball.',
      execution:
        'Bridge hips up, curl ball in toward glutes, extend back out without letting hips drop.',
      mistake: 'Sagging hips to floor.'
    },
    regression: 'Floor Slider Leg Curl',
    progression: 'Single-Leg Swiss Ball Curl'
  },
  {
    id: 'ex-post-frog-pumps',
    name: 'Floor Frog Pumps (Glute Burnout)',
    category: 'Legs',
    pattern: 'Hip Extension / Abduction',
    equipment: 'Bodyweight',
    muscles: ['Gluteus Maximus'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Lie on back, soles of feet pressed together (butterfly pose).',
      execution:
        'Bridge hips up while keeping knees flared wide, squeeze glutes at top, high rep tempo.',
      mistake: 'Pushing from lower back.'
    },
    regression: 'Standard Glute Bridge',
    progression: 'Dumbbell Frog Pumps'
  },
  {
    id: 'ex-post-band-lateral-walk',
    name: 'Mini-Band Lateral Monster Walk',
    category: 'Legs',
    pattern: 'Abduction / Activation',
    equipment: 'Resistance Band',
    muscles: ['Gluteus Medius', 'Tensor Fasciae Latae'],
    bodyRegions: ['hip_r', 'hip_l', 'knee_r', 'knee_l'],
    cues: {
      setup: 'Band placed around ankles or above knees. Quarter squat athletic stance.',
      execution:
        'Step laterally keeping constant band tension, feet straight ahead. Never let knees collapse.',
      mistake: 'Turning toes outward.'
    },
    regression: 'Clamshell on Mat',
    progression: 'Band Walk around Toes'
  },
  {
    id: 'ex-post-clamshell-band',
    name: 'Side-Lying Banded Clamshell',
    category: 'Legs',
    pattern: 'Hip External Rotation',
    equipment: 'Resistance Band',
    muscles: ['Gluteus Medius (Posterior Fibers)'],
    bodyRegions: ['hip_r', 'hip_l'],
    cues: {
      setup: 'Lie on side, hips stacked, knees bent 90 degrees with band above knees.',
      execution:
        'Keep heels glued together, rotate top knee upward without rolling pelvis backward.',
      mistake: 'Rolling pelvis backward.'
    },
    regression: 'Bodyweight Clamshell',
    progression: 'Elevated Clamshell'
  },
  {
    id: 'ex-post-reverse-hyper',
    name: 'Reverse Hyperextension Machine',
    category: 'Legs',
    pattern: 'Hip Extension / Decompression',
    equipment: 'Machine',
    muscles: ['Gluteus Maximus', 'Hamstrings', 'Lumbar Decompression'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Lie torso down on pad, strap around ankles, grip handles.',
      execution:
        'Swing legs backward and up to horizontal using glutes, control the swing forward into traction.',
      mistake: 'Over-swinging past horizontal.'
    },
    regression: 'Floor Reverse Hyper',
    progression: 'Weighted Reverse Hyper'
  },
  {
    id: 'ex-post-seated-good-morning',
    name: 'Seated Barbell Good Morning (Thoracic/Hamstring)',
    category: 'Legs',
    pattern: 'Hinge',
    equipment: 'Barbell',
    muscles: ['Adductors', 'Hamstrings', 'Erector Spinae'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Sit on flat bench with wide stance, bar on upper back.',
      execution: 'Hinge forward between thighs with flat back, pause, sit back tall.',
      mistake: 'Rounding spine.'
    },
    regression: 'Dumbbell Seated Good Morning',
    progression: 'Standing Good Morning'
  },
  {
    id: 'ex-post-single-leg-curl-machine',
    name: 'Single-Leg Standing / Lying Hamstring Curl',
    category: 'Legs',
    pattern: 'Unilateral Hamstring',
    equipment: 'Machine',
    muscles: ['Biceps Femoris (Symmetry)'],
    bodyRegions: ['knee_r', 'knee_l', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Pad behind Achilles on working leg.',
      execution: 'Curl heel smoothly toward glute, hold 1s, 3s eccentric.',
      mistake: 'Jerking body to start rep.'
    },
    regression: 'Banded Leg Curl',
    progression: 'Eccentric Single-Leg Lowering'
  },
  {
    id: 'ex-post-deficit-deadlift',
    name: 'Deficit Conventional Deadlift (1-2 Inches)',
    category: 'Back',
    pattern: 'Hinge / Extended ROM',
    equipment: 'Barbell',
    muscles: ['Hamstrings', 'Glutes', 'Lats', 'Quads'],
    bodyRegions: ['lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup: 'Stand on a 1-inch plate or platform, bar over laces.',
      execution: 'Hinge deep, maintain rigid lumbar extension, drive floor away.',
      mistake: 'Rounding back due to excessive deficit.'
    },
    regression: 'Floor Deadlift',
    progression: 'Snatch-Grip Deadlift'
  },
  {
    id: 'ex-post-kettlebell-deadlift',
    name: 'Dual Kettlebell Suitcase Deadlift',
    category: 'Legs',
    pattern: 'Hinge',
    equipment: 'Kettlebell',
    muscles: ['Glutes', 'Hamstrings', 'Grip', 'Anti-Lateral Flexion'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Stand between two kettlebells, feet hip-width.',
      execution: 'Hinge down, grab handles, wedge hips in and stand tall.',
      mistake: 'Squatting rather than hinging.'
    },
    regression: 'Single Kettlebell Deadlift',
    progression: 'Barbell Deadlift'
  },

  // --- SHOULDERS / DELTOIDS & ROTATOR CUFF (20 Movements) ---
  {
    id: 'ex-overhead-press-barbell',
    name: 'Standing Barbell Overhead Press (OHP)',
    category: 'Shoulders',
    pattern: 'Vertical Push',
    equipment: 'Barbell',
    muscles: ['Anterior Deltoid', 'Lateral Deltoid', 'Triceps', 'Upper Pectoralis', 'Core'],
    bodyRegions: [
      'shoulder_r',
      'shoulder_l',
      'lumbar_spine',
      'cervical_spine',
      'wrist_hand_r',
      'wrist_hand_l'
    ],
    cues: {
      setup:
        'Bar in front rack resting on clavicles, grip slightly wider than shoulders, glutes and abs locked.',
      execution:
        'Press bar straight up, tilting head back slightly as bar passes nose, then push head forward through window at lockout.',
      mistake: 'Leaning back excessively into a standing incline bench press.'
    },
    regression: 'Seated Dumbbell Shoulder Press or Landmine Press',
    progression: 'Push Press'
  },
  {
    id: 'ex-seated-db-press',
    name: 'Seated Dumbbell Shoulder Press',
    category: 'Shoulders',
    pattern: 'Vertical Push',
    equipment: 'Dumbbells',
    muscles: ['Anterior & Lateral Deltoids', 'Triceps'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup:
        'Bench upright (75–85° angle). Dumbbells at ear height with palms angled 45 degrees inward.',
      execution: 'Press overhead in scapular plane without banging dumbbells together at top.',
      mistake: 'Flaring elbows 90 degrees out sideways.'
    },
    regression: 'Half-Kneeling Landmine Press',
    progression: 'Standing Dumbbell Overhead Press'
  },
  {
    id: 'ex-shoulder-arnold-press',
    name: 'Seated Arnold Dumbbell Press',
    category: 'Shoulders',
    pattern: 'Vertical Push / Rotational',
    equipment: 'Dumbbells',
    muscles: ['Anterior, Lateral & Rear Deltoids', 'Rotator Cuff'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Sit on bench, dumbbells held at chin level with palms facing you (supinated).',
      execution:
        'As you press overhead, rotate palms outward so palms face forward at top lockout. Reverse on descent.',
      mistake: 'Jerking the rotation or banging weights.'
    },
    regression: 'Neutral Seated DB Press',
    progression: 'Standing Arnold Press'
  },
  {
    id: 'ex-shoulder-z-press',
    name: 'Seated Floor Z-Press (Strict Core & Shoulders)',
    category: 'Shoulders',
    pattern: 'Vertical Push',
    equipment: 'Barbell',
    muscles: ['Deltoids', 'Core (Transverse Abdominis)', 'Thoracic Extensors'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'lumbar_spine', 'hamstring_r', 'hamstring_l'],
    cues: {
      setup:
        'Sit flat on floor with legs spread in V-shape. Torso strictly upright with zero back support.',
      execution:
        'Unrack barbell at clavicle level, press straight overhead without leaning back. Zero leg drive.',
      mistake: 'Slumping lower back or falling backward.'
    },
    regression: 'Seated DB Press',
    progression: 'Dumbbell Z-Press'
  },
  {
    id: 'ex-db-lateral-raise',
    name: 'Dumbbell Lateral Raise (Scapular Plane)',
    category: 'Shoulders',
    pattern: 'Abduction / Lateral',
    equipment: 'Dumbbells',
    muscles: ['Lateral Deltoid', 'Supraspinatus'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Slight forward torso lean (15 degrees), dumbbells in front of thighs.',
      execution:
        'Raise arms in scapular plane (30 degrees forward of torso) lead with elbows to shoulder height. Pour no water.',
      mistake: 'Swinging torso or raising dumbbells above shoulder height.'
    },
    regression: 'Cable Lateral Raise',
    progression: 'Pause Lateral Raise'
  },
  {
    id: 'ex-cable-lateral-raise',
    name: 'Behind-the-Back Cable Lateral Raise',
    category: 'Shoulders',
    pattern: 'Abduction / Lateral',
    equipment: 'Cable',
    muscles: ['Lateral Deltoid (Continuous Tension)'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Cable set at wrist height behind back. Hold pillar with non-working hand.',
      execution:
        'Raise cable smoothly out to side to shoulder height, hold 1s at top, 3s negative.',
      mistake: 'Shrugging trap upward.'
    },
    regression: 'Dumbbell Lateral Raise',
    progression: 'Egyptian Lateral Raise (Leaning)'
  },
  {
    id: 'ex-shoulder-lu-raise',
    name: 'Lu Lateral-to-Overhead Raise',
    category: 'Shoulders',
    pattern: 'Lateral / Full Scapular Upward Rotation',
    equipment: 'Dumbbells',
    muscles: ['Lateral Deltoid', 'Trapezius', 'Serratus Anterior'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Light dumbbells at sides, tall posture.',
      execution:
        'Raise dumbbells in a continuous smooth circle until dumbbells meet overhead, lower under full control.',
      mistake: 'Using heavy weights; keep load light (2-6 kg).'
    },
    regression: 'Standard Lateral Raise',
    progression: 'Plate Lu Raise'
  },
  {
    id: 'ex-reverse-pec-deck',
    name: 'Machine Reverse Flye (Rear Delts)',
    category: 'Shoulders',
    pattern: 'Horizontal Abduction',
    equipment: 'Machine',
    muscles: ['Posterior Deltoid', 'Infraspinatus', 'Rhomboids'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Chest against pad, handles at shoulder height, neutral or pronated grip.',
      execution:
        'Flye handles backward in a wide horizontal arc using rear delts. Do not squeeze scaps excessively.',
      mistake: 'Using traps to yank the handles back.'
    },
    regression: 'Band Face Pull',
    progression: 'Cable Rear Delt Flye'
  },
  {
    id: 'ex-shoulder-prone-rear-delt',
    name: 'Incline Prone Rear Delt Dumbbell Flye',
    category: 'Shoulders',
    pattern: 'Horizontal Abduction',
    equipment: 'Dumbbells',
    muscles: ['Posterior Deltoid', 'Rhomboids'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Lie chest down on 30° incline bench. Dumbbells hanging.',
      execution: 'Sweep arms wide and slightly back with soft elbow bend, leading with pinkies.',
      mistake: 'Using momentum.'
    },
    regression: 'Band Pull-Apart',
    progression: 'Cable Cross Rear Delt'
  },
  {
    id: 'ex-shoulder-front-raise-db',
    name: 'Alternating Incline Dumbbell Front Raise',
    category: 'Shoulders',
    pattern: 'Shoulder Flexion',
    equipment: 'Dumbbells',
    muscles: ['Anterior Deltoid', 'Upper Pectoralis'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Lie on 45° incline bench, dumbbells hanging at sides.',
      execution: 'Raise one dumbbell forward to eye level with thumbs up, pause, lower slowly.',
      mistake: 'Swinging weights.'
    },
    regression: 'Standing Front Raise',
    progression: 'Barbell Front Raise'
  },
  {
    id: 'ex-shoulder-wide-upright-row',
    name: 'Wide-Grip Cable Upright Row',
    category: 'Shoulders',
    pattern: 'Vertical Pull / Deltoid',
    equipment: 'Cable',
    muscles: ['Lateral Deltoids', 'Upper Traps'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Wide overhand grip (1.5x shoulder width) on cable bar. Stand tall.',
      execution: 'Pull bar to lower sternum with elbows leading wide. Keep bar close to body.',
      mistake: 'Using narrow grip, which causes severe subacromial impingement.'
    },
    regression: 'Lateral Raise',
    progression: 'Dumbbell Upright Row'
  },
  {
    id: 'ex-shoulder-barbell-shrug',
    name: 'Barbell Shrug (Controlled Pause)',
    category: 'Shoulders',
    pattern: 'Scapular Elevation',
    equipment: 'Barbell',
    muscles: ['Upper Trapezius'],
    bodyRegions: ['cervical_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Hold barbell at thighs with double overhand grip, feet hip-width.',
      execution: 'Shrug shoulders straight up toward ears, hold 2s at peak, lower under control.',
      mistake: 'Rolling shoulders in circles.'
    },
    regression: 'Dumbbell Shrug',
    progression: 'Trap Bar Shrug'
  },
  {
    id: 'ex-shoulder-db-shrug',
    name: 'Dumbbell Shrug with 3-Second Hold',
    category: 'Shoulders',
    pattern: 'Scapular Elevation',
    equipment: 'Dumbbells',
    muscles: ['Upper Trapezius', 'Levator Scapulae'],
    bodyRegions: ['cervical_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Dumbbells held at sides, tall posture.',
      execution:
        'Elevate shoulders straight up, hold for 3 full seconds at peak, lower completely.',
      mistake: 'Craning neck forward.'
    },
    regression: 'Band Shrug',
    progression: 'Barbell Shrug'
  },
  {
    id: 'ex-shoulder-kettlebell-halo',
    name: 'Standing Kettlebell Halo Flow',
    category: 'Shoulders',
    pattern: 'Circumduction / Stability',
    equipment: 'Kettlebell',
    muscles: ['Rotator Cuff', 'Deltoids', 'Core Anti-Extension'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'cervical_spine'],
    cues: {
      setup: 'Hold kettlebell upside down by horns at chest level. Stand tall with abs braced.',
      execution:
        'Circle the bell smoothly around your head as close to neck as possible without moving head. Alternate directions.',
      mistake: 'Moving the head around the kettlebell.'
    },
    regression: 'Light Plate Halo',
    progression: 'Half-Kneeling Halo'
  },
  {
    id: 'ex-shoulder-scapular-pushup',
    name: 'Prone Scapular Push-Up (Serratus Activation)',
    category: 'Shoulders',
    pattern: 'Protraction / Retraction',
    equipment: 'Bodyweight',
    muscles: ['Serratus Anterior', 'Scapular Stabilizers'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Top of push-up position, arms locked straight throughout.',
      execution:
        'Pinch shoulder blades together allowing chest to dip 2 inches, then push floor away aggressively spreading scaps.',
      mistake: 'Bending elbows.'
    },
    regression: 'Quadruped Scapular Push-Up',
    progression: 'Feet-Elevated Scapular Push-Up'
  },
  {
    id: 'ex-shoulder-ytw-prone',
    name: 'Prone Incline Y-T-W Scapular Series',
    category: 'Shoulders',
    pattern: 'Scapular Posterior Control',
    equipment: 'Dumbbells',
    muscles: ['Lower Traps (Y)', 'Mid Traps (T)', 'Rotator Cuff (W)'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Lie chest down on 30° bench with micro-weights (1-2kg).',
      execution:
        'Perform 6 reps of Y (thumbs up at 45°), 6 reps of T (thumbs up out sideways), 6 reps of W (elbows tucked, external rotation).',
      mistake: 'Shrugging neck up.'
    },
    regression: 'Bodyweight Floor Y-T-W',
    progression: 'Cable Y-Raise'
  },
  {
    id: 'ex-shoulder-external-rot-cable',
    name: 'Standing Cable Shoulder External Rotation',
    category: 'Shoulders',
    pattern: 'Rotator Cuff Isolation',
    equipment: 'Cable',
    muscles: ['Infraspinatus', 'Teres Minor'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Towel roll pinned between elbow and ribs. Elbow bent 90 degrees.',
      execution: 'Rotate forearm outward smoothly away from belly. Hold 1s, control return.',
      mistake: 'Letting elbow drift away from ribs.'
    },
    regression: 'Side-Lying DB External Rotation',
    progression: '90/90 Cable External Rotation'
  },
  {
    id: 'ex-shoulder-cuban-press',
    name: 'Dumbbell Cuban Press',
    category: 'Shoulders',
    pattern: 'Upright Row + External Rotation + Press',
    equipment: 'Dumbbells',
    muscles: ['Rotator Cuff', 'Rear Delts', 'Deltoids'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Light dumbbells in hand, standing tall.',
      execution:
        'High row to 90°, rotate forearms back to vertical, press overhead. Reverse in exact sequence.',
      mistake: 'Using heavy weights.'
    },
    regression: 'Face Pull with External Rotation',
    progression: 'Barbell Cuban Press'
  },
  {
    id: 'ex-shoulder-push-press',
    name: 'Barbell Push Press (Triple Extension)',
    category: 'Shoulders',
    pattern: 'Vertical Dynamic Push',
    equipment: 'Barbell',
    muscles: ['Deltoids', 'Triceps', 'Quadriceps', 'Glutes'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'knee_r', 'knee_l', 'lumbar_spine'],
    cues: {
      setup: 'Front rack position. Dip knees 3-4 inches vertically.',
      execution: 'Explode through legs, driving bar overhead and locking out with strong lockout.',
      mistake: 'Dipping forward onto toes.'
    },
    regression: 'Strict Overhead Press',
    progression: 'Split Jerk'
  },
  {
    id: 'ex-shoulder-landmine-half-kneel',
    name: 'Half-Kneeling Landmine Shoulder Press',
    category: 'Shoulders',
    pattern: 'Scapular Plane Press',
    equipment: 'Barbell',
    muscles: ['Anterior Deltoid', 'Serratus', 'Core'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Half-kneeling on mat. Barbell end at shoulder height.',
      execution: 'Press up and forward along barbell angle. Reach at top with shoulder blade.',
      mistake: 'Arching lower back.'
    },
    regression: 'Seated DB Press',
    progression: 'Standing Single-Arm Landmine Press'
  },

  // --- ARMS / BICEPS, TRICEPS & FOREARMS (18 Movements) ---
  {
    id: 'ex-barbell-curl',
    name: 'Standing Barbell Bicep Curl',
    category: 'Arms',
    pattern: 'Elbow Flexion',
    equipment: 'Barbell',
    muscles: ['Biceps Brachii (Short & Long Heads)', 'Brachialis'],
    bodyRegions: ['elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Shoulder-width underhand grip, elbows pinned to sides, stand tall.',
      execution:
        'Curl bar up toward shoulders without swinging elbows forward. Squeeze biceps for 1 second at top.',
      mistake: 'Leaning torso back and using hip momentum.'
    },
    regression: 'Dumbbell Alternating Curl',
    progression: 'Strict Arm Blaster Barbell Curl'
  },
  {
    id: 'ex-db-hammer-curl',
    name: 'Dumbbell Hammer Curl (Neutral Grip)',
    category: 'Arms',
    pattern: 'Elbow Flexion',
    equipment: 'Dumbbells',
    muscles: ['Brachioradialis', 'Brachialis', 'Biceps'],
    bodyRegions: ['elbow_r', 'elbow_l'],
    cues: {
      setup: 'Hold dumbbells at sides with palms facing each other (neutral grip).',
      execution: 'Curl dumbbells upward keeping thumbs pointing toward ceiling throughout.',
      mistake: 'Rotating palms into supination.'
    },
    regression: 'Cable Rope Hammer Curl',
    progression: 'Cross-Body Hammer Curl'
  },
  {
    id: 'ex-incline-db-curl',
    name: 'Incline Dumbbell Bicep Curl (45°)',
    category: 'Arms',
    pattern: 'Elbow Flexion (Long Head Stretch)',
    equipment: 'Dumbbells',
    muscles: ['Biceps Brachii (Long Head)'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Sit back on 45-degree incline bench, arms hanging straight down behind torso.',
      execution:
        'Curl dumbbells while keeping upper arms pinned perpendicular to floor. Feel the deep stretch at bottom.',
      mistake: 'Swinging elbows forward.'
    },
    regression: 'Standing DB Curl',
    progression: 'Spider Curl'
  },
  {
    id: 'ex-arms-preacher-curl',
    name: 'EZ-Bar Preacher Curl',
    category: 'Arms',
    pattern: 'Elbow Flexion (Short Head)',
    equipment: 'Barbell',
    muscles: ['Biceps Brachii (Short Head)', 'Brachialis'],
    bodyRegions: ['elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Armpits snug over preacher pad, triceps resting flat on cushion.',
      execution:
        'Curl bar up toward chin, lower under 3-second control stopping just short of full hyperextension.',
      mistake: 'Hyperextending elbows abruptly under heavy load.'
    },
    regression: 'Dumbbell Concentration Curl',
    progression: 'Single-Arm Dumbbell Preacher Curl'
  },
  {
    id: 'ex-arms-concentration-curl',
    name: 'Seated Dumbbell Concentration Curl',
    category: 'Arms',
    pattern: 'Elbow Flexion Isolation',
    equipment: 'Dumbbells',
    muscles: ['Biceps Brachii (Peak Contraction)'],
    bodyRegions: ['elbow_r', 'elbow_l'],
    cues: {
      setup: 'Sit on bench edge, tricep wedged against inside of thigh. Arm hanging straight.',
      execution: 'Curl dumbbell up toward face without moving upper arm. Squeeze 1s at top.',
      mistake: 'Using shoulder to swing weight.'
    },
    regression: 'Standing DB Curl',
    progression: 'Spider Curl'
  },
  {
    id: 'ex-arms-spider-curl',
    name: 'Incline Prone Spider Curl',
    category: 'Arms',
    pattern: 'Elbow Flexion (Full Shortening)',
    equipment: 'Dumbbells',
    muscles: ['Biceps Brachii (Peak Short Head)'],
    bodyRegions: ['elbow_r', 'elbow_l'],
    cues: {
      setup: 'Lie chest down on 45° incline bench, arms hanging perpendicular to floor.',
      execution: 'Curl dumbbells up toward forehead without letting elbows swing back.',
      mistake: 'Swinging elbows back.'
    },
    regression: 'Preacher Curl',
    progression: 'Barbell Spider Curl'
  },
  {
    id: 'ex-arms-cable-rope-curl',
    name: 'Cable Rope Hammer Curl',
    category: 'Arms',
    pattern: 'Elbow Flexion',
    equipment: 'Cable',
    muscles: ['Brachialis', 'Brachioradialis'],
    bodyRegions: ['elbow_r', 'elbow_l'],
    cues: {
      setup: 'Rope attached to low cable. Palms facing each other.',
      execution: 'Curl rope up and spread rope ends apart at top peak contraction.',
      mistake: 'Standing too far away.'
    },
    regression: 'Banded Hammer Curl',
    progression: 'Heavy DB Hammer Curl'
  },
  {
    id: 'ex-arms-reverse-curl-ez',
    name: 'Standing EZ-Bar Reverse Curl (Overhand)',
    category: 'Arms',
    pattern: 'Forearm & Brachioradialis',
    equipment: 'Barbell',
    muscles: ['Brachioradialis', 'Wrist Extensors', 'Brachialis'],
    bodyRegions: ['elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Overhand grip on EZ-bar, elbows pinned to sides.',
      execution: 'Curl bar up keeping wrists rigid and straight. Lower under strict control.',
      mistake: 'Letting wrists collapse into flexion.'
    },
    regression: 'Reverse DB Curl',
    progression: 'Thick Grip Reverse Barbell Curl'
  },
  {
    id: 'ex-tricep-rope-pushdown',
    name: 'Triceps Rope Pushdown',
    category: 'Arms',
    pattern: 'Elbow Extension',
    equipment: 'Cable',
    muscles: ['Triceps (Lateral & Medial Heads)'],
    bodyRegions: ['elbow_r', 'elbow_l'],
    cues: {
      setup: 'Elbows pinned to sides, tall posture with slight 5-degree forward lean.',
      execution:
        'Push rope down, spreading handles apart at the bottom to achieve peak tricep contraction.',
      mistake: 'Letting elbows flare forward and back during repetitions.'
    },
    regression: 'Band Pushdown',
    progression: 'Overhead Cable Triceps Extension'
  },
  {
    id: 'ex-skull-crusher-ez',
    name: 'Lying EZ-Bar Skull Crusher',
    category: 'Arms',
    pattern: 'Elbow Extension',
    equipment: 'Barbell',
    muscles: ['Triceps (Long & Medial Heads)'],
    bodyRegions: ['elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Lie on flat bench, arms tilted 10 degrees back toward head from vertical.',
      execution:
        'Bend elbows to lower bar smoothly to crown of head or behind bench. Extend back to starting angle.',
      mistake: 'Flaring elbows outward or dropping bar directly onto face.'
    },
    regression: 'Dumbbell Floor Skull Crusher',
    progression: 'Incline Bench Skull Crusher'
  },
  {
    id: 'ex-overhead-rope-triceps',
    name: 'Overhead Cable Rope Triceps Extension',
    category: 'Arms',
    pattern: 'Elbow Extension (Long Head Stretch)',
    equipment: 'Cable',
    muscles: ['Triceps Brachii (Long Head)'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup:
        'Facing away from high pulley in split stance, rope behind head, elbows pointing forward.',
      execution:
        'Extend forearms forward and lockout, spreading rope ends. Keep upper arms stationary.',
      mistake: 'Moving shoulders instead of pivoting at elbows.'
    },
    regression: 'Dumbbell Overhead Extension',
    progression: 'Single-Arm Cable Overhead Tricep'
  },
  {
    id: 'ex-arms-db-overhead-triceps',
    name: 'Seated Two-Handed Dumbbell Overhead Extension',
    category: 'Arms',
    pattern: 'Elbow Extension',
    equipment: 'Dumbbells',
    muscles: ['Triceps Brachii (Long Head)'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Sit upright, cup underside of dumbbell head with both hands overhead.',
      execution: 'Lower dumbbell behind neck keeping elbows tucked in, extend arms overhead.',
      mistake: 'Flaring elbows wide.'
    },
    regression: 'Cable Rope Extension',
    progression: 'Single-Arm DB Overhead Extension'
  },
  {
    id: 'ex-arms-cable-kickback',
    name: 'Cable Triceps Kickback (Zero Momentum)',
    category: 'Arms',
    pattern: 'Elbow Extension Isolation',
    equipment: 'Cable',
    muscles: ['Triceps Brachii (Lateral Head)'],
    bodyRegions: ['elbow_r', 'elbow_l'],
    cues: {
      setup: 'Hinge forward at waist, elbow pinned to ribcage at 90 degrees.',
      execution: 'Extend forearm straight back, squeeze tricep hard for 1s, return under control.',
      mistake: 'Swinging elbow back and forth.'
    },
    regression: 'Band Kickback',
    progression: 'Dumbbell Kickback'
  },
  {
    id: 'ex-arms-jm-press',
    name: 'Barbell JM Press',
    category: 'Arms',
    pattern: 'Close Press + Extension Hybrid',
    equipment: 'Barbell',
    muscles: ['Triceps Brachii (Medial & Lateral)'],
    bodyRegions: ['elbow_r', 'elbow_l', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Lie on flat bench. Grip bar shoulder-width.',
      execution:
        'Lower bar toward neck/clavicle by bending elbows while keeping them slightly flared forward. Press up.',
      mistake: 'Using excessive load.'
    },
    regression: 'Close-Grip Bench Press',
    progression: 'Heavy Barbell JM Press'
  },
  {
    id: 'ex-arms-bench-dips',
    name: 'Bench Triceps Dips (Feet on Floor)',
    category: 'Arms',
    pattern: 'Vertical Push',
    equipment: 'Bodyweight',
    muscles: ['Triceps Brachii', 'Anterior Deltoid'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Hands on bench edge behind you, feet flat on floor with knees at 90 degrees.',
      execution: 'Lower hips down close to bench until elbows reach 90 degrees, press back up.',
      mistake: 'Drifting hips far away from bench, over-stretching anterior shoulder.'
    },
    regression: 'Wall Dips',
    progression: 'Parallel Bar Dips'
  },
  {
    id: 'ex-arms-wrist-curl',
    name: 'Seated Dumbbell Wrist Flexion Curl',
    category: 'Arms',
    pattern: 'Wrist Flexion',
    equipment: 'Dumbbells',
    muscles: ['Forearm Flexors'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Forearms rested on thighs, wrists hanging off knees, palms facing up.',
      execution: 'Uncurl dumbbell down onto fingertips, then curl wrist up forcefully.',
      mistake: 'Lifting forearms off thighs.'
    },
    regression: 'Banded Wrist Curl',
    progression: 'Barbell Wrist Curl'
  },
  {
    id: 'ex-arms-reverse-wrist-curl',
    name: 'Seated Dumbbell Wrist Extension Curl',
    category: 'Arms',
    pattern: 'Wrist Extension',
    equipment: 'Dumbbells',
    muscles: ['Forearm Extensors (Lateral Epicondyle Remodeling)'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l', 'elbow_r', 'elbow_l'],
    cues: {
      setup: 'Forearms rested on thighs with palms facing down, wrists hanging off knees.',
      execution: 'Extend wrists upward, hold 1 second, lower under strict 3-second control.',
      mistake: 'Using heavy weights.'
    },
    regression: 'Band Wrist Extension',
    progression: 'Barbell Reverse Wrist Curl'
  },
  {
    id: 'ex-arms-cross-body-curl',
    name: 'Dumbbell Cross-Body Hammer Curl',
    category: 'Arms',
    pattern: 'Elbow Flexion',
    equipment: 'Dumbbells',
    muscles: ['Brachialis', 'Biceps Long Head'],
    bodyRegions: ['elbow_r', 'elbow_l'],
    cues: {
      setup: 'Stand tall with dumbbells at sides.',
      execution:
        'Curl one dumbbell diagonally across chest toward opposite shoulder with neutral grip. Alternate arms.',
      mistake: 'Swinging the shoulder.'
    },
    regression: 'Standard Hammer Curl',
    progression: 'Weighted Cross-Body Curl'
  },

  // --- CALVES, SHINS & ANKLES (6 Movements) ---
  {
    id: 'ex-calves-standing-raise',
    name: 'Standing Barbell / Machine Calf Raise',
    category: 'Legs',
    pattern: 'Plantarflexion (Gastrocnemius Focus)',
    equipment: 'Machine',
    muscles: ['Gastrocnemius', 'Achilles Tendon'],
    bodyRegions: ['ankle_r', 'ankle_l', 'achilles'],
    cues: {
      setup: 'Balls of feet on step edge, knees straight but not hyperlocked.',
      execution:
        'Lower heels for full stretch, pause 2s at bottom, drive up onto big toes and hold 2s peak contraction.',
      mistake: 'Bouncing rapidly without pausing at stretch.'
    },
    regression: 'Flat Floor Calf Raise',
    progression: 'Single-Leg Standing Calf Raise'
  },
  {
    id: 'ex-calves-seated-raise',
    name: 'Seated Machine Calf Raise (Soleus Focus)',
    category: 'Legs',
    pattern: 'Plantarflexion (Knee Bent)',
    equipment: 'Machine',
    muscles: ['Soleus Muscle', 'Achilles Tendon'],
    bodyRegions: ['ankle_r', 'ankle_l'],
    cues: {
      setup: 'Pad clamped over lower thighs, knees bent 90 degrees.',
      execution: 'Lower heels into deep stretch, drive up onto balls of feet, hold 2s.',
      mistake: 'Rushing reps.'
    },
    regression: 'Bodyweight Seated Calf Raise',
    progression: 'Single-Leg Seated Raise'
  },
  {
    id: 'ex-calves-single-leg-bodyweight',
    name: 'Single-Leg Deficit Calf Raise',
    category: 'Legs',
    pattern: 'Unilateral Plantarflexion',
    equipment: 'Bodyweight',
    muscles: ['Gastrocnemius', 'Ankle Stabilizers'],
    bodyRegions: ['ankle_r', 'ankle_l'],
    cues: {
      setup: 'Stand on one foot on edge of stairs, light finger touch on wall for balance.',
      execution: 'Full deep heel drop, slow 3-second rise to top height, 2-second hold.',
      mistake: 'Pushing from fingers.'
    },
    regression: 'Two-Leg Calf Raise',
    progression: 'Dumbbell-Loaded Single-Leg Raise'
  },
  {
    id: 'ex-calves-tibialis-raise',
    name: 'Wall Tibialis Anterior Raise (Shin Sparing)',
    category: 'Legs',
    pattern: 'Dorsiflexion',
    equipment: 'Bodyweight',
    muscles: ['Tibialis Anterior (Shin Splints / Ankle Sparing)'],
    bodyRegions: ['ankle_r', 'ankle_l', 'shin'],
    cues: {
      setup: 'Lean buttocks against wall with legs straight, heels placed 1-2 feet away from wall.',
      execution:
        'Pull toes and forefoot up toward shins as high as possible. Hold 2s, lower slowly.',
      mistake: 'Bending knees.'
    },
    regression: 'Heels closer to wall',
    progression: 'Tibialis Bar / Strap Loaded'
  },
  {
    id: 'ex-calves-farmers-toe-walk',
    name: "Farmer's Walk on Toes (Calf & Core Endurance)",
    category: 'Legs',
    pattern: 'Locomotion / Isometric',
    equipment: 'Dumbbells',
    muscles: ['Gastrocnemius', 'Soleus', 'Ankle Stabilizers'],
    bodyRegions: ['ankle_r', 'ankle_l'],
    cues: {
      setup: 'Hold dumbbells at sides, rise up onto balls of feet as high as possible.',
      execution: 'Walk forward smoothly for 40 meters without letting heels touch floor.',
      mistake: 'Collapsing onto flat feet mid-set.'
    },
    regression: 'Bodyweight Toe Walk',
    progression: 'Heavy Kettlebell Toe Walk'
  },
  {
    id: 'ex-calves-ankle-jump-rope',
    name: 'Pogo Ankle Hops (Stiffness & Tendon Elasticity)',
    category: 'Legs',
    pattern: 'Ballistic Elasticity',
    equipment: 'Bodyweight',
    muscles: ['Achilles Tendon', 'Gastrocnemius', 'Plantar Fascia'],
    bodyRegions: ['ankle_r', 'ankle_l'],
    cues: {
      setup: 'Stand on balls of feet with stiff ankles and minimal knee bend.',
      execution: 'Bounce rhythmically off the balls of feet, spending minimal time on the floor.',
      mistake: 'Deep knee bending.'
    },
    regression: 'Calf Raises',
    progression: 'Single-Leg Pogo Hops'
  },

  // --- CORE & ABS (30 Comprehensive Movements) ---
  {
    id: 'ex-dead-bug',
    name: 'Dead Bug (Contralateral Reach)',
    category: 'Core',
    pattern: 'Anti-Extension Core',
    equipment: 'Bodyweight',
    muscles: ['Transverse Abdominis', 'Rectus Abdominis', 'Pelvic Floor'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup:
        'Lie on back, knees at 90 degrees above hips, arms pointing to ceiling. Press lower back flush against floor.',
      execution:
        'Slowly extend opposite arm and opposite leg simultaneously while keeping lower back locked to floor. Return.',
      mistake: 'Allowing the lower back to arch off the floor during the reach.'
    },
    regression: 'Dead Bug with Taps (Leg only, bent knee)',
    progression: 'Dead Bug with Resistance Band'
  },
  {
    id: 'ex-core-bird-dog',
    name: 'Bird-Dog Contralateral Extension',
    category: 'Core',
    pattern: 'Anti-Rotation & Lumbar Sparing',
    equipment: 'Bodyweight',
    muscles: ['Erector Spinae', 'Gluteus Maximus', 'Multifidus', 'Transverse Abdominis'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup:
        'Quadruped on hands and knees, wrists under shoulders, knees under hips. Neutral spine.',
      execution:
        'Simultaneously reach right arm forward and left leg backward until parallel to floor. Hold 3s, return without twisting hips.',
      mistake: 'Hyperextending lower back or tilting hips sideways.'
    },
    regression: 'Leg-Only Bird-Dog',
    progression: 'Bird-Dog with Square Drawing / Banded'
  },
  {
    id: 'ex-core-bird-dog-row',
    name: 'Bird-Dog Single-Arm Dumbbell Row',
    category: 'Core',
    pattern: 'Anti-Rotation Horizontal Pull',
    equipment: 'Dumbbells',
    muscles: ['Lats', 'Core Anti-Rotation', 'Gluteal Stabilizers'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Quadruped on bench. Extend opposite leg straight back. Hold dumbbell in free hand.',
      execution:
        'Row dumbbell toward hip while holding leg completely motionless. Maintain level hips.',
      mistake: 'Twisting pelvis.'
    },
    regression: 'Standard Bird-Dog',
    progression: 'Bird-Dog Row on Floor'
  },
  {
    id: 'ex-core-dead-bug-pullover',
    name: 'Dead Bug with Lat Pullover',
    category: 'Core',
    pattern: 'Anti-Extension',
    equipment: 'Dumbbells',
    muscles: ['Transverse Abdominis', 'Lats', 'Serratus'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Lie on back holding light dumbbell above chest. Lower back flat to floor.',
      execution:
        'Lower dumbbell overhead while extending one leg forward. Pull back simultaneously without arching back.',
      mistake: 'Arching lumbar spine.'
    },
    regression: 'Standard Dead Bug',
    progression: 'Double-Leg Dead Bug Pullover'
  },
  {
    id: 'ex-rkc-plank',
    name: 'RKC Hardstyle Plank',
    category: 'Core',
    pattern: 'Isometric Anti-Extension',
    equipment: 'Bodyweight',
    muscles: ['Rectus Abdominis', 'Transverse Abdominis', 'Glutes', 'Adductors'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Forearm plank position, fists clenched, feet together.',
      execution:
        'Squeeze glutes maximally, pull elbows toward toes and toes toward elbows creates maximal tension. Hold 15–20s.',
      mistake: 'Passive holding with sagging lower back.'
    },
    regression: 'Kneeling Plank',
    progression: 'Long-Lever Plank'
  },
  {
    id: 'ex-pallof-press',
    name: 'Standing Pallof Press',
    category: 'Core',
    pattern: 'Anti-Rotation',
    equipment: 'Cable',
    muscles: ['Internal & External Obliques', 'Transverse Abdominis'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup:
        'Stand perpendicular to cable tower, feet shoulder-width, hold handle with both hands at sternum.',
      execution:
        'Press handle straight out in front of chest. Hold 2 seconds against rotational pull, return smoothly.',
      mistake: 'Allowing the cable to rotate your torso or hips toward the machine.'
    },
    regression: 'Half-Kneeling Pallof Press',
    progression: 'Pallof Press with Overhead Raise'
  },
  {
    id: 'ex-core-pallof-half-kneeling',
    name: 'Half-Kneeling Pallof Press',
    category: 'Core',
    pattern: 'Anti-Rotation Core',
    equipment: 'Cable',
    muscles: ['Obliques', 'Glute Medius', 'Transverse Abdominis'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Half-kneel with inside knee down (closest to machine). Tall posture.',
      execution: 'Press cable handle straight out from chest. Hold 3s, resist rotation.',
      mistake: 'Leaning torso sideways.'
    },
    regression: 'Tall-Kneeling Pallof',
    progression: 'Standing Pallof Press'
  },
  {
    id: 'ex-core-pallof-overhead',
    name: 'Pallof Press with Overhead Raise',
    category: 'Core',
    pattern: 'Anti-Rotation & Anti-Extension',
    equipment: 'Cable',
    muscles: ['Obliques', 'Serratus', 'Rectus Abdominis'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Stand perpendicular to cable. Press handle out in front of chest.',
      execution:
        'From lockout, raise arms overhead while resisting rotational torque. Lower to chest height, return.',
      mistake: 'Arching lower back.'
    },
    regression: 'Standard Pallof Press',
    progression: 'Pallof Walkout'
  },
  {
    id: 'ex-ab-wheel-rollout',
    name: 'Kneeling Ab Wheel Rollout',
    category: 'Core',
    pattern: 'Anti-Extension',
    equipment: 'Ab Wheel',
    muscles: ['Rectus Abdominis', 'Lats', 'Transverse Abdominis'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup:
        'Kneel on mat with hips slightly tucked (posterior tilt), hands on wheel directly under shoulders.',
      execution:
        'Roll wheel forward smoothly as far as you can maintain a rigid neutral spine. Pull back through abs and lats.',
      mistake: 'Allowing the lower back to sag into extension at the bottom.'
    },
    regression: 'Stability Ball Rollout',
    progression: 'Standing Ab Wheel Rollout to Wall'
  },
  {
    id: 'ex-core-ab-wheel-standing',
    name: 'Standing Ab Wheel Rollout to Wall / Ramp',
    category: 'Core',
    pattern: 'Anti-Extension Peak',
    equipment: 'Ab Wheel',
    muscles: ['Rectus Abdominis', 'Lats', 'Full Core Wall'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Stand facing wall 3-4 feet away, wheel against wall.',
      execution: 'Roll wheel up wall into full reach, maintain pelvic posterior tilt, return.',
      mistake: 'Dropping into lumbar hyperextension.'
    },
    regression: 'Kneeling Ab Wheel Rollout',
    progression: 'Full Standing Floor Rollout'
  },
  {
    id: 'ex-hanging-leg-raise',
    name: 'Hanging Straight-Leg Raise',
    category: 'Core',
    pattern: 'Hip Flexion / Abdominal Compression',
    equipment: 'Pull-Up Bar',
    muscles: ['Rectus Abdominis', 'Iliopsoas', 'Forearms / Grip'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Dead hang from pull-up bar, active shoulders engaged.',
      execution:
        'Raise straight legs upward smoothly until toes touch or exceed parallel, curling pelvis up. Lower under control without swinging.',
      mistake: 'Using pendulum swing momentum.'
    },
    regression: 'Hanging Knee Raise',
    progression: 'Toes-to-Bar'
  },
  {
    id: 'ex-core-hanging-knee-raise',
    name: 'Hanging Knee-to-Elbow Raise',
    category: 'Core',
    pattern: 'Hip & Pelvic Flexion',
    equipment: 'Pull-Up Bar',
    muscles: ['Rectus Abdominis', 'Hip Flexors', 'Grip'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Hang from bar with active shoulders.',
      execution:
        'Curl knees up toward chest, rounding pelvis at top to contract abs. Lower without swinging.',
      mistake: 'Kicking knees up without posterior pelvic tilt.'
    },
    regression: "Captain's Chair Knee Raise",
    progression: 'Hanging Straight Leg Raise'
  },
  {
    id: 'ex-core-captains-chair',
    name: "Captain's Chair Leg-Hip Raise",
    category: 'Core',
    pattern: 'Hip / Trunk Flexion',
    equipment: 'Machine',
    muscles: ['Rectus Abdominis', 'Hip Flexors'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Forearms on pads, back flat against cushion, legs hanging straight.',
      execution: 'Raise knees to chest level with controlled posterior pelvic tilt. Lower slowly.',
      mistake: 'Swinging legs.'
    },
    regression: 'Floor Reverse Crunch',
    progression: 'Hanging Knee Raise'
  },
  {
    id: 'ex-cable-woodchopper-high-low',
    name: 'Standing Cable Woodchopper (High to Low)',
    category: 'Core',
    pattern: 'Rotational Power',
    equipment: 'Cable',
    muscles: ['Internal & External Obliques', 'Transverse Abdominis'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Cable set to highest pulley, stand sideways to tower with wide athletic base.',
      execution:
        'Chop diagonally down and across torso toward opposite knee by pivoting back foot and engaging hips. Return slowly.',
      mistake: 'Bending arms and pulling with biceps.'
    },
    regression: 'Kneeling Cable Chop',
    progression: 'Medicine Ball Rotational Slam'
  },
  {
    id: 'ex-cable-woodchopper-low-high',
    name: 'Standing Cable Woodchopper (Low to High)',
    category: 'Core',
    pattern: 'Rotational Power',
    equipment: 'Cable',
    muscles: ['Obliques', 'Serratus Anterior', 'Hip Rotators'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Low pulley, athletic stance perpendicular to tower.',
      execution:
        'Drive from back hip, rotating diagonally upward across torso to opposite shoulder with straight arms.',
      mistake: 'Twisting the lower back without pivoting the hips.'
    },
    regression: 'Resistance Band Diagonal Lift',
    progression: 'High-Velocity Medicine Ball Throw'
  },
  {
    id: 'ex-core-woodchopper-horizontal',
    name: 'Standing Cable Horizontal Anti-Rotation Chop',
    category: 'Core',
    pattern: 'Rotational Core',
    equipment: 'Cable',
    muscles: ['Obliques', 'Transverse Abdominis'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Cable set at chest height. Wide stance.',
      execution:
        'Rotate arms horizontally across chest in a smooth arc, pivoting back foot. Reverse under control.',
      mistake: 'Bending arms.'
    },
    regression: 'Pallof Press',
    progression: 'High-to-Low Chop'
  },
  {
    id: 'ex-copenhagen-plank',
    name: 'Copenhagen Adductor Plank (Long Lever)',
    category: 'Core',
    pattern: 'Anti-Lateral Flexion / Adductor',
    equipment: 'Bodyweight',
    muscles: ['Hip Adductor Longus / Magnus', 'Internal & External Obliques'],
    bodyRegions: ['groin', 'hip_r', 'hip_l', 'knee_r', 'knee_l'],
    cues: {
      setup:
        'Side plank on forearm. Top foot rests on bench, bottom leg floats freely under bench.',
      execution:
        'Lift hips into a straight rigid line, holding entire body suspended via adductor and core strength.',
      mistake: 'Sagging hips or rotating shoulders forward.'
    },
    regression: 'Copenhagen Plank Short Lever (Knee on bench)',
    progression: 'Dynamic Copenhagen Hip Raise'
  },
  {
    id: 'ex-core-copenhagen-short',
    name: 'Copenhagen Adductor Plank (Short Lever / Knee)',
    category: 'Core',
    pattern: 'Anti-Lateral Flexion / Adductor Sparing',
    equipment: 'Bodyweight',
    muscles: ['Adductors', 'Obliques', 'Pelvic Stabilizers'],
    bodyRegions: ['groin', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Forearm side plank. Place inside of top knee on bench (short lever).',
      execution: 'Lift hips so body forms a straight diagonal line. Hold 20s.',
      mistake: 'Dropping hips.'
    },
    regression: 'Side Plank on Floor',
    progression: 'Long Lever Copenhagen Plank'
  },
  {
    id: 'ex-side-plank-rotation',
    name: 'Forearm Side Plank with Thread-the-Needle',
    category: 'Core',
    pattern: 'Anti-Lateral Flexion & Rotation',
    equipment: 'Bodyweight',
    muscles: ['Obliques', 'Quadratus Lumborum', 'Gluteus Medius'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Side plank on elbow, feet stacked, top arm pointing straight up.',
      execution:
        'Reach top arm down and thread it under torso, rotating chest toward floor, then unthread back to vertical.',
      mistake: 'Allowing hips to drop during rotation.'
    },
    regression: 'Static Side Plank',
    progression: 'Side Plank with Top Leg Abduction'
  },
  {
    id: 'ex-side-plank-hip-abduction',
    name: 'Side Plank with Hip Abduction (Star Plank)',
    category: 'Core',
    pattern: 'Lateral Core & Hip Stability',
    equipment: 'Bodyweight',
    muscles: ['Gluteus Medius', 'Obliques', 'Quadratus Lumborum'],
    bodyRegions: ['hip_r', 'hip_l', 'lumbar_spine'],
    cues: {
      setup: 'Standard forearm side plank, straight line from head to heels.',
      execution:
        'Raise top leg smoothly toward ceiling keeping toes pointed forward, hold 1 second, lower without dropping hips.',
      mistake: 'Rotating top hip backward.'
    },
    regression: 'Side Plank from Knees',
    progression: 'Side Plank with Band Around Ankles'
  },
  {
    id: 'ex-core-side-plank-elevated',
    name: 'Forearm Side Plank with Feet Elevated',
    category: 'Core',
    pattern: 'Anti-Lateral Flexion',
    equipment: 'Bodyweight',
    muscles: ['Quadratus Lumborum', 'Obliques'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Forearm on floor, both feet elevated on bench.',
      execution: 'Hold perfectly straight line from ankles to ears. 30s per side.',
      mistake: 'Hips dipping.'
    },
    regression: 'Floor Side Plank',
    progression: 'Elevated Side Plank with Hip Dips'
  },
  {
    id: 'ex-suitcase-carry',
    name: 'Single-Arm Suitcase Carry',
    category: 'Core',
    pattern: 'Anti-Lateral Flexion',
    equipment: 'Dumbbells',
    muscles: ['Quadratus Lumborum', 'Obliques', 'Grip / Forearms'],
    bodyRegions: ['lumbar_spine', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Pick up one heavy dumbbell in right hand, left arm out for balance if needed.',
      execution:
        'Walk in a slow, deliberate straight line without leaning away from or toward the weight. Zero pelvic tilt.',
      mistake: 'Tilting shoulders sideways to compensate for load.'
    },
    regression: "Two-Arm Farmer's Carry",
    progression: "Waiter's Walk (Overhead)"
  },
  {
    id: 'ex-farmers-carry',
    name: "Heavy Farmer's Carry (Trap Bar / Dumbbells)",
    category: 'Core',
    pattern: 'Loaded Carry / Posture',
    equipment: 'Dumbbells',
    muscles: ['Trapezius', 'Forearms', 'Core', 'Glutes'],
    bodyRegions: ['wrist_hand_r', 'wrist_hand_l', 'shoulder_r', 'shoulder_l', 'lumbar_spine'],
    cues: {
      setup: 'Stand tall with heavy dumbbells in each hand. Shoulders down and back.',
      execution:
        'Walk 30–50 meters in smooth, heel-to-toe strides with tall posture. Maintain rigid core tension throughout.',
      mistake: 'Shrugging shoulders up toward ears or slouching forward.'
    },
    regression: 'Lighter Dumbbell Carry',
    progression: 'Trap Bar Loaded Carry'
  },
  {
    id: 'ex-core-waiter-walk',
    name: "Single-Arm Waiter's Walk (Overhead)",
    category: 'Core',
    pattern: 'Overhead Stability & Anti-Lateral Flexion',
    equipment: 'Kettlebell',
    muscles: ['Rotator Cuff', 'Serratus Anterior', 'Obliques', 'Core'],
    bodyRegions: ['shoulder_r', 'shoulder_l', 'lumbar_spine'],
    cues: {
      setup: 'Press kettlebell overhead, lock elbow, pack shoulder blade down.',
      execution: 'Walk 30 meters slowly with perfectly vertical posture. Zero side bend.',
      mistake: 'Hyperextending lumbar spine.'
    },
    regression: 'Suitcase Carry',
    progression: 'Cross-Body Carry (One Overhead, One Suitcase)'
  },
  {
    id: 'ex-hollow-body-hold',
    name: 'Gymnastic Hollow Body Hold',
    category: 'Core',
    pattern: 'Anti-Extension / Core Compression',
    equipment: 'Bodyweight',
    muscles: ['Rectus Abdominis', 'Transverse Abdominis', 'Hip Flexors'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup:
        'Lie on back, press lumbar spine flat into ground. Arms extended overhead, legs straight.',
      execution:
        'Lift shoulders and legs 4 inches off floor, creating a banana/canoe shape. Hold 20–30 seconds.',
      mistake: 'Letting lower back arch off floor.'
    },
    regression: 'Tuck Hollow Body (knees bent)',
    progression: 'Hollow Body Rocks'
  },
  {
    id: 'ex-core-dragon-flag',
    name: 'Dragon Flag (Eccentric Lowering)',
    category: 'Core',
    pattern: 'Extreme Anti-Extension',
    equipment: 'Bodyweight',
    muscles: ['Rectus Abdominis', 'Lats', 'Full Anterior Chain'],
    bodyRegions: ['lumbar_spine', 'cervical_spine'],
    cues: {
      setup: 'Lie on bench gripping bench edges behind head. Drive body up onto shoulders.',
      execution:
        'Lower entire torso and legs as a single rigid board toward bench over 4 seconds. Zero hip bend.',
      mistake: 'Bending at hips.'
    },
    regression: 'Tuck Dragon Flag',
    progression: 'Full Dragon Flag'
  },
  {
    id: 'ex-stir-the-pot',
    name: 'Swiss Ball Stir-the-Pot',
    category: 'Core',
    pattern: 'Dynamic Anti-Extension',
    equipment: 'Bodyweight / Swiss Ball',
    muscles: ['Anterior Core', 'Shoulder Stabilizers', 'Obliques'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Forearms rested on top of swiss ball, plank position with feet wide.',
      execution:
        'Rotate forearms in a circular stirring motion (clockwise then counter-clockwise) without moving hips.',
      mistake: 'Hips swaying side to side.'
    },
    regression: 'Plank on Swiss Ball (Static)',
    progression: 'Single-Leg Stir the Pot'
  },
  {
    id: 'ex-parallette-l-sit',
    name: 'Parallette / Bench L-Sit Hold',
    category: 'Core',
    pattern: 'Compression Isometric',
    equipment: 'Bodyweight',
    muscles: ['Rectus Abdominis', 'Hip Flexors', 'Triceps', 'Serratus'],
    bodyRegions: ['lumbar_spine', 'wrist_hand_r', 'wrist_hand_l'],
    cues: {
      setup: 'Hands on parallettes or bench edges, arms locked out straight.',
      execution:
        'Depress shoulders down, lift body and extend legs straight forward parallel to floor in an "L". Hold.',
      mistake: 'Slumping shoulders.'
    },
    regression: 'Tuck L-Sit (Knees to chest)',
    progression: 'V-Sit Hold'
  },
  {
    id: 'ex-russian-twist',
    name: 'Russian Twist (Controlled Rotation)',
    category: 'Core',
    pattern: 'Rotational Strength',
    equipment: 'Bodyweight / Dumbbells',
    muscles: ['Internal & External Obliques', 'Rectus Abdominis'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Sit on floor, knees bent, lean torso back 45 degrees, chest proud.',
      execution:
        'Rotate shoulders smoothly from side to side, tapping floor with hands. Controlled 2s tempo per side.',
      mistake: 'Violently twisting with a slumped, rounded lower back.'
    },
    regression: 'Feet flat on floor',
    progression: 'Weighted Russian Twist with Plate'
  },
  {
    id: 'ex-cable-kneeling-crunch',
    name: 'Kneeling Cable Abdominal Crunch',
    category: 'Core',
    pattern: 'Trunk Flexion',
    equipment: 'Cable',
    muscles: ['Rectus Abdominis (Upper & Lower)'],
    bodyRegions: ['lumbar_spine', 'cervical_spine'],
    cues: {
      setup: 'Kneel in front of cable stack, hold rope attachment behind neck.',
      execution:
        'Contract abs to curl ribcage down toward pelvis. Do not sit back onto heels; isolate the trunk flexion.',
      mistake: 'Hinging at hips instead of curling the spine.'
    },
    regression: 'Floor Reverse Crunch',
    progression: 'Standing Cable Crunch'
  },
  {
    id: 'ex-reverse-crunch-incline',
    name: 'Incline Bench Reverse Crunch',
    category: 'Core',
    pattern: 'Posterior Pelvic Tilt',
    equipment: 'Bodyweight',
    muscles: ['Lower Rectus Abdominis', 'Obliques'],
    bodyRegions: ['lumbar_spine'],
    cues: {
      setup: 'Lie on incline bench head at top gripping handles.',
      execution:
        'Curl pelvis up off the bench toward chest, lifting tailbone 2-3 inches. Lower under strict 3-second control.',
      mistake: 'Swinging legs with momentum.'
    },
    regression: 'Flat Floor Reverse Crunch',
    progression: 'Dragon Flag Progression'
  },
  {
    id: 'ex-core-landmine-rainbow',
    name: 'Standing Landmine Torso Rotation (Rainbow)',
    category: 'Core',
    pattern: 'Anti-Rotation / Rotational Strength',
    equipment: 'Barbell',
    muscles: ['Obliques', 'Transverse Abdominis', 'Shoulders'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Hold barbell collar with arms straight at eye level. Athletic wide stance.',
      execution:
        'Rotate barbell in a wide rainbow arc down to right hip, reverse to eye level, then to left hip. Keep hips square.',
      mistake: 'Twisting lower back without core brace.'
    },
    regression: 'Kneeling Landmine Rainbow',
    progression: 'Heavy Load Landmine Rotation'
  },
  {
    id: 'ex-core-bear-crawl-hold',
    name: 'Bear Crawl Isometric Hover Hold',
    category: 'Core',
    pattern: 'Quadruped Anti-Extension',
    equipment: 'Bodyweight',
    muscles: ['Transverse Abdominis', 'Serratus', 'Quads'],
    bodyRegions: ['lumbar_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Hands under shoulders, knees under hips. Float knees 1 inch off floor.',
      execution: 'Hold position motionless with flat back for 45s. Breathe into diaphragm.',
      mistake: 'Piking hips up.'
    },
    regression: 'Quadruped Bird-Dog',
    progression: 'Bear Crawl Forward/Backward Steps'
  },

  // --- MOBILITY, REHAB & SPARING (18 Movements) ---
  {
    id: 'ex-cat-cow',
    name: 'Cat-Cow Spinal Articulation Flow',
    category: 'Mobility & Rehab',
    pattern: 'Spinal Flexion / Extension',
    equipment: 'Bodyweight',
    muscles: ['Erector Spinae', 'Multifidus', 'Abdominals'],
    bodyRegions: ['lumbar_spine', 'thoracic_spine', 'cervical_spine'],
    cues: {
      setup: 'Hands under shoulders, knees under hips on mat.',
      execution:
        'Inhale into Cow (belly drops, chest lifts, gaze up softly). Exhale into Cat (round spine, tuck chin, tuck pelvis).',
      mistake: 'Forcing range of motion into painful extremes.'
    },
    regression: 'Seated Cat-Cow in Chair',
    progression: 'Segmental Spine Waves'
  },
  {
    id: 'ex-hip-90-90',
    name: '90/90 Hip Mobility Flow & Switch',
    category: 'Mobility & Rehab',
    pattern: 'Internal / External Hip Rotation',
    equipment: 'Bodyweight',
    muscles: ['Gluteal Complex', 'Piriformis', 'Hip Capsule'],
    bodyRegions: ['hip_r', 'hip_l', 'groin'],
    cues: {
      setup:
        'Sit on floor, front leg bent 90° in external rotation, back leg bent 90° in internal rotation.',
      execution:
        'Sit tall, hinge chest over front shin for 30s. Transition by pivoting knees to other side without hands touching.',
      mistake: 'Slumping lower back.'
    },
    regression: 'Hands supported on floor behind you',
    progression: 'Hands-Free 90/90 Get-Up'
  },
  {
    id: 'ex-wall-slide-serratus',
    name: 'Scapular Wall Slide with Foam Roller',
    category: 'Mobility & Rehab',
    pattern: 'Scapular Upward Rotation',
    equipment: 'Bodyweight',
    muscles: ['Serratus Anterior', 'Lower Trapezius', 'Rotator Cuff'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Forearms rested against foam roller on wall, staggered stance.',
      execution:
        'Roll arms upward into full overhead reach, protracting scaps smoothly at the top. Lower with control.',
      mistake: 'Arching the lower back to fake overhead range.'
    },
    regression: 'Floor Wall Slide',
    progression: 'Wall Slide with Resistance Band'
  },
  {
    id: 'ex-mob-thoracic-extension',
    name: 'Thoracic Spine Foam Roll Extension & Reach',
    category: 'Mobility & Rehab',
    pattern: 'Thoracic Mobility',
    equipment: 'Foam Roller',
    muscles: ['Thoracic Spine', 'Erector Spinae', 'Pecs'],
    bodyRegions: ['thoracic_spine', 'cervical_spine'],
    cues: {
      setup: 'Lie with foam roller across upper back, support head with hands, knees bent.',
      execution:
        'Extend upper back gently over roller without arching lower back. Move roller 1 inch at a time.',
      mistake: 'Hyperextending lumbar spine.'
    },
    regression: 'T-Spine Cat-Cow',
    progression: 'Bench Thoracic Extension with Dowel'
  },
  {
    id: 'ex-mob-worlds-greatest',
    name: "World's Greatest Stretch (Lunge + T-Spine Rotation)",
    category: 'Mobility & Rehab',
    pattern: 'Multi-Planar Mobility',
    equipment: 'Bodyweight',
    muscles: ['Hip Flexors', 'Hamstrings', 'Thoracic Spine', 'Adductors'],
    bodyRegions: ['hip_r', 'hip_l', 'thoracic_spine', 'groin'],
    cues: {
      setup: 'Deep forward lunge, both hands inside front foot.',
      execution:
        'Drop inside elbow toward floor, then rotate arm up toward ceiling tracking with eyes. 5 reps per side.',
      mistake: 'Rounding lower back.'
    },
    regression: 'Knee-Down Lunge Rotation',
    progression: "Dynamic Walking World's Greatest Stretch"
  },
  {
    id: 'ex-mob-band-pull-apart',
    name: 'Resistance Band Pull-Apart (Overhand & Underhand)',
    category: 'Mobility & Rehab',
    pattern: 'Scapular Retraction',
    equipment: 'Resistance Band',
    muscles: ['Rear Delts', 'Rhomboids', 'Mid Traps'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Hold light resistance band at eye level with arms straight.',
      execution:
        'Pull band apart until it touches sternum, squeezing shoulder blades together. Reverse slowly.',
      mistake: 'Arching back.'
    },
    regression: 'Lighter Band Tension',
    progression: 'Band Pull-Apart with 3s Pause'
  },
  {
    id: 'ex-mob-couch-stretch',
    name: 'Couch Stretch (Psoas & Rectus Femoris Release)',
    category: 'Mobility & Rehab',
    pattern: 'Hip Extension Stretch',
    equipment: 'Wall / Bench',
    muscles: ['Psoas Major', 'Rectus Femoris', 'Hip Capsule'],
    bodyRegions: ['hip_r', 'hip_l', 'knee_r', 'knee_l'],
    cues: {
      setup: 'Back knee into wall corner, shin flush against wall. Front foot in lunge.',
      execution:
        'Squeeze glute on trailing leg, raise torso upright. Hold 60s per side with deep breathing.',
      mistake: 'Hyperextending lumbar spine instead of squeezing glute.'
    },
    regression: 'Rear knee 6 inches away from wall',
    progression: 'Arms overhead reach in couch stretch'
  },
  {
    id: 'ex-mob-pigeon-stretch',
    name: 'Elevated Pigeon Stretch on Box (Glute / Piriformis)',
    category: 'Mobility & Rehab',
    pattern: 'External Rotation Stretch',
    equipment: 'Box / Bench',
    muscles: ['Piriformis', 'Gluteus Medius', 'Hip Rotators'],
    bodyRegions: ['hip_r', 'hip_l', 'si_joint'],
    cues: {
      setup: 'Place front shin flat across bench or box at hip height.',
      execution:
        'Keep pelvis square, hinge chest forward over shin until deep outer hip stretch. 60s hold.',
      mistake: 'Twisting pelvis sideways.'
    },
    regression: 'Figure-4 Stretch on Back',
    progression: 'Floor Pigeon Stretch'
  },
  {
    id: 'ex-mob-thread-needle',
    name: 'Quadruped Thread-the-Needle (Thoracic Rotation)',
    category: 'Mobility & Rehab',
    pattern: 'Thoracic Mobility',
    equipment: 'Bodyweight',
    muscles: ['Thoracic Rotators', 'Rhomboids', 'Posterior Capsule'],
    bodyRegions: ['thoracic_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Hands and knees on floor.',
      execution:
        'Reach one arm under torso across floor until back of shoulder rests gently on mat. Exhale deep.',
      mistake: 'Twisting hips off center.'
    },
    regression: 'Seated T-Spine Rotation',
    progression: 'Thread-the-Needle with Foam Roller'
  },
  {
    id: 'ex-mob-ankle-band-glide',
    name: 'Band-Distracted Ankle Dorsiflexion Mobilization',
    category: 'Mobility & Rehab',
    pattern: 'Talocrural Mobilization',
    equipment: 'Resistance Band',
    muscles: ['Talocrural Joint Capsule', 'Soleus / Achilles'],
    bodyRegions: ['ankle_r', 'ankle_l'],
    cues: {
      setup:
        'Thick band anchored low behind you, looped over talus bone (front of ankle crease). Step forward into lunge.',
      execution:
        'Drive knee forward over toes against band distraction, hold 3s, pulse for 15 reps.',
      mistake: 'Placing band on shin rather than talus.'
    },
    regression: 'Calf Wall Stretch',
    progression: 'Slant Board Dorsiflexion Stretch'
  },
  {
    id: 'ex-mob-adductor-rockback',
    name: 'Half-Kneeling Adductor Rockback',
    category: 'Mobility & Rehab',
    pattern: 'Adductor Mobility',
    equipment: 'Bodyweight',
    muscles: ['Gracilis', 'Adductor Magnus', 'Hip Capsule'],
    bodyRegions: ['groin', 'hip_r', 'hip_l'],
    cues: {
      setup: 'Hands and knees on mat. Extend one leg straight out to side, foot flat on floor.',
      execution:
        'Rock hips backward toward heel while keeping extended leg straight. Feel groin stretch, return.',
      mistake: 'Rounding spine.'
    },
    regression: 'Frog Stretch',
    progression: 'Cossack Squat'
  },
  {
    id: 'ex-mob-dead-hang',
    name: 'Passive Barbell / Pull-Up Bar Dead Hang',
    category: 'Mobility & Rehab',
    pattern: 'Spinal Decompression',
    equipment: 'Pull-Up Bar',
    muscles: ['Latissimus Dorsi', 'Spinal Decompression', 'Rotator Cuff Space'],
    bodyRegions: ['lumbar_spine', 'thoracic_spine', 'shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Grip bar shoulder-width, hang with full bodyweight relaxed.',
      execution:
        'Breathe deeply into ribcage for 30–60 seconds, feeling traction along spine and shoulders.',
      mistake: 'Tensing shoulders up into neck.'
    },
    regression: 'Feet supported on floor/box',
    progression: 'Single-Arm Assisted Dead Hang'
  },
  {
    id: 'ex-mob-jefferson-curl-sparing',
    name: 'Light Jefferson Curl (Vertebral Articulation Sparing)',
    category: 'Mobility & Rehab',
    pattern: 'Segmental Spinal Flexion',
    equipment: 'Dumbbells',
    muscles: ['Posterior Spinal Ligaments', 'Hamstrings'],
    bodyRegions: ['lumbar_spine', 'thoracic_spine', 'cervical_spine'],
    cues: {
      setup: 'Stand on box or floor with light weight (4-8 kg max).',
      execution:
        'Tuck chin to chest, slowly roll down one vertebra at a time into full hamstring stretch. Reverse roll back up.',
      mistake: 'Using heavy weights. Strictly contraindicated during acute disc herniation.'
    },
    regression: 'Bodyweight Jefferson Curl',
    progression: 'Elevated Box Jefferson Curl'
  },
  {
    id: 'ex-mob-shinbox-switch',
    name: 'Shinbox Hip Internal/External Rotation Switch',
    category: 'Mobility & Rehab',
    pattern: 'Hip Rotation Flow',
    equipment: 'Bodyweight',
    muscles: ['Hip Capsule', 'Glutes', 'Adductors'],
    bodyRegions: ['hip_r', 'hip_l'],
    cues: {
      setup: 'Sit on floor in 90/90 position.',
      execution: 'Rotate knees open smoothly from side to side without moving feet anchors.',
      mistake: 'Lifting feet off the floor.'
    },
    regression: 'Hands behind back for support',
    progression: 'Hands-Free Shinbox Extension'
  },
  {
    id: 'ex-mob-doorway-pec',
    name: 'Doorway Pectoral Stretch (Staggered Stance)',
    category: 'Mobility & Rehab',
    pattern: 'Pec / Anterior Shoulder Stretch',
    equipment: 'Doorway',
    muscles: ['Pectoralis Major & Minor', 'Anterior Capsule'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Forearms rested against doorway at 90 degrees.',
      execution:
        'Step one foot forward through doorway until gentle stretch across chest. Hold 30s.',
      mistake: 'Arching lower back.'
    },
    regression: 'One arm at a time',
    progression: 'High-Arm Angle Doorway Stretch'
  },
  {
    id: 'ex-mob-sleeper-stretch',
    name: 'Side-Lying Sleeper Stretch (Gentle Internal Rotation)',
    category: 'Mobility & Rehab',
    pattern: 'Rotator Cuff Posterior Capsule',
    equipment: 'Bodyweight',
    muscles: ['Posterior Shoulder Capsule', 'Infraspinatus'],
    bodyRegions: ['shoulder_r', 'shoulder_l'],
    cues: {
      setup: 'Lie on working side with elbow bent 90 degrees directly out from shoulder.',
      execution:
        'Gently press wrist down toward floor with opposite hand until mild stretch. Do not force.',
      mistake: 'Aggressive downward forcing.'
    },
    regression: 'Cross-Body Arm Stretch',
    progression: 'Active Internal Rotation Liftoffs'
  },
  {
    id: 'ex-mob-standing-psoas',
    name: 'Standing Hip Flexor Lunge Stretch with Side Bend',
    category: 'Mobility & Rehab',
    pattern: 'Anterior Hip Stretch',
    equipment: 'Bodyweight',
    muscles: ['Psoas Major', 'Quadratus Lumborum', 'Rectus Femoris'],
    bodyRegions: ['hip_r', 'hip_l', 'lumbar_spine'],
    cues: {
      setup: 'Split stance lunge. Tuck pelvis under (posterior tilt).',
      execution: 'Reach arm on rear leg side straight up and gently side bend away from back leg.',
      mistake: 'Hyperextending lower back.'
    },
    regression: 'Kneeling Lunge Stretch',
    progression: 'Couch Stretch'
  },
  {
    id: 'ex-mob-seated-piriformis',
    name: 'Seated Chair Figure-4 Piriformis Stretch',
    category: 'Mobility & Rehab',
    pattern: 'Hip External Rotation Sparing',
    equipment: 'Chair',
    muscles: ['Piriformis', 'Sciatic Nerve Decompression'],
    bodyRegions: ['hip_r', 'hip_l', 'si_joint'],
    cues: {
      setup: 'Sit tall in chair. Cross right ankle over left knee.',
      execution:
        'Keep spine straight and hinge forward from hips until comfortable stretch in right glute. 45s hold.',
      mistake: 'Slumping spine.'
    },
    regression: 'Supine Figure-4',
    progression: 'Pigeon on Box'
  }
];

/**
 * Clinical Evaluation Engine for Exercise Safety
 * Evaluates movement pattern against active injuries and returns standard safety badges:
 * - 'allow': Safe to perform without restriction
 * - 'modify': Technique / grip / angle modification recommended
 * - 'warn': Submaximal load / RPE capped at 7
 * - 'block': Strictly prohibited / skipped due to high injury risk
 * - 'review_required': Severe pathology (grade >= 7 or red flag) requiring physio sign-off
 */
export function evaluateExerciseSafety(exercise, activeInjuries = []) {
  if (!activeInjuries || activeInjuries.length === 0) {
    return {
      status: 'allow',
      badge: 'allow',
      badgeClass: 'badge-allow',
      reason: 'Safe movement pattern. Zero active injuries or joint restrictions reported.',
      allowed: true,
      blocked: false
    };
  }

  for (const inj of activeInjuries) {
    const area = (inj.area || inj.bodyPart || '').toLowerCase();
    const severity = Number(inj.severity) || 1;
    const isAcute =
      severity >= 7 ||
      inj.status === 'acute' ||
      inj.status === 'flare_up' ||
      Boolean(inj.isRedFlag);
    const injName = inj.name || inj.area || 'Active Injury';

    // 1. Red-Flag or Critical Severity (Grade 8+) -> review_required
    if (severity >= 8 || inj.isRedFlag) {
      const regionMatch = exercise.bodyRegions?.some(
        (r) => r.includes(area) || area.includes(r.split('_')[0])
      );
      if (regionMatch) {
        return {
          status: 'review_required',
          badge: 'review_required',
          badgeClass: 'badge-review',
          reason: `Critical severity (${severity}/10) on ${injName}. Requires clinical clearance before resistance loading.`,
          allowed: false,
          blocked: true
        };
      }
    }

    // 2. KNEE INJURIES (Meniscus, Patellofemoral, ACL, Tendinopathy)
    if (area.includes('knee') || area.includes('patell')) {
      const isSquatOrLunge =
        exercise.pattern?.toLowerCase().includes('squat') ||
        exercise.pattern?.toLowerCase().includes('lunge') ||
        exercise.name.includes('Squat') ||
        exercise.name.includes('Lunge') ||
        exercise.name.includes('Leg Extension') ||
        exercise.name.includes('Sissy Squat');

      if (isSquatOrLunge) {
        if (severity >= 5 || isAcute) {
          return {
            status: 'block',
            badge: 'block',
            badgeClass: 'badge-block',
            reason: `Strictly blocked: Deep knee flexion contraindicated during active ${injName} (severity ${severity}/10).`,
            allowed: false,
            blocked: true
          };
        }
        if (exercise.name.includes('Leg Extension') || exercise.name.includes('Sissy Squat')) {
          return {
            status: 'modify',
            badge: 'modify',
            badgeClass: 'badge-modify',
            reason: `High patellofemoral shear. Swap to Spanish Squat or Wall Sit Isometric.`,
            allowed: true,
            blocked: false
          };
        }
        if (severity >= 3) {
          return {
            status: 'warn',
            badge: 'warn',
            badgeClass: 'badge-warn',
            reason: `Moderate knee stress. Limit depth to parallel, cap RPE <= 7, and avoid knee slide over toes.`,
            allowed: true,
            blocked: false
          };
        }
      }
    }

    // 3. LOWER BACK & LUMBAR SPINE (Disc, Facet, SI Joint, Sciatica)
    if (
      area.includes('back') ||
      area.includes('lumbar') ||
      area.includes('spine') ||
      area.includes('si_joint')
    ) {
      if (
        exercise.name.includes('Conventional Deadlift') ||
        exercise.name.includes('Back Squat') ||
        exercise.name.includes('Good Morning') ||
        exercise.name.includes('Barbell Bent-Over Row')
      ) {
        if (severity >= 5 || isAcute) {
          return {
            status: 'block',
            badge: 'block',
            badgeClass: 'badge-block',
            reason: `High compressive spinal axial load. Blocked for active ${injName}. Swap to Chest-Supported Row or Belt Squat.`,
            allowed: false,
            blocked: true
          };
        }
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Lumbar shear risk. Swap to High-Handle Trap Bar or Chest-Supported alternatives. Avoid spinal flexion under load.`,
          allowed: true,
          blocked: false
        };
      }
      if (
        exercise.name.includes('Russian Twist') ||
        exercise.name.includes('Sit-Up') ||
        exercise.name.includes('Crunch')
      ) {
        if (severity >= 4) {
          return {
            status: 'block',
            badge: 'block',
            badgeClass: 'badge-block',
            reason: `Loaded spinal flexion/rotation aggravates lumbar discs. Swap to isometric Bird-Dog or Pallof Press.`,
            allowed: false,
            blocked: true
          };
        }
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Avoid repeated spinal flexion. Maintain neutral spine and brace transverse abdominis.`,
          allowed: true,
          blocked: false
        };
      }
    }

    // 4. SHOULDER & ROTATOR CUFF (Impingement, Labrum, Biceps Tendon)
    if (area.includes('shoulder') || area.includes('rotator') || area.includes('labrum')) {
      if (
        exercise.name.includes('Behind-the-Neck') ||
        exercise.name.includes('Upright Row') ||
        exercise.name.includes('Dips')
      ) {
        return {
          status: 'block',
          badge: 'block',
          badgeClass: 'badge-block',
          reason: `Extreme subacromial shear forces. Contraindicated for ${injName}.`,
          allowed: false,
          blocked: true
        };
      }
      if (
        exercise.pattern?.includes('Vertical Push') ||
        exercise.name.includes('Overhead Press') ||
        exercise.name.includes('Shoulder Press')
      ) {
        if (severity >= 5 || isAcute) {
          return {
            status: 'block',
            badge: 'block',
            badgeClass: 'badge-block',
            reason: `Overhead impingement hazard with ${injName}. Swap to Half-Kneeling Landmine Press.`,
            allowed: false,
            blocked: true
          };
        }
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Press in the scapular plane (30° forward) using neutral dumbbells. Avoid full overhead barbell lockout.`,
          allowed: true,
          blocked: false
        };
      }
      if (exercise.name.includes('Flat Bench Press')) {
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Dumbbell Floor Press reduces anterior capsule extension stress on ${injName}.`,
          allowed: true,
          blocked: false
        };
      }
    }

    // 5. HIP, GROIN & ADDUCTOR INJURIES
    if (
      area.includes('hip') ||
      area.includes('groin') ||
      area.includes('adductor') ||
      area.includes('labral')
    ) {
      if (
        exercise.name.includes('Cossack') ||
        exercise.name.includes('Sumo') ||
        exercise.name.includes('Wide-Stance')
      ) {
        if (severity >= 4) {
          return {
            status: 'block',
            badge: 'block',
            badgeClass: 'badge-block',
            reason: `Extreme hip abduction/adduction strain. Blocked for ${injName}. Swap to neutral narrow-stance squats.`,
            allowed: false,
            blocked: true
          };
        }
        return {
          status: 'warn',
          badge: 'warn',
          badgeClass: 'badge-warn',
          reason: `High adductor stretch. Perform at 70% depth with controlled eccentric.`,
          allowed: true,
          blocked: false
        };
      }
    }

    // 6. ELBOW & FOREARM INJURIES (Tennis / Golfer's Elbow)
    if (area.includes('elbow') || area.includes('forearm')) {
      if (exercise.name.includes('Barbell Curl') || exercise.name.includes('Skull Crusher')) {
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Fixed straight bar stresses epicondyles. Swap to Neutral-Grip Dumbbell Hammer or Cable Rope.`,
          allowed: true,
          blocked: false
        };
      }
      if (exercise.name.includes('Deadlift') && severity >= 4) {
        return {
          status: 'warn',
          badge: 'warn',
          badgeClass: 'badge-warn',
          reason: `High grip tension stresses flexor tendons. Use lifting straps to bypass forearm loading.`,
          allowed: true,
          blocked: false
        };
      }
    }

    // 7. WRIST & HAND INJURIES
    if (area.includes('wrist') || area.includes('hand') || area.includes('tfcc')) {
      if (exercise.name.includes('Front Squat') || exercise.name.includes('Clean')) {
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Extreme wrist extension required by clean grip. Use cross-arm grip or lifting straps.`,
          allowed: true,
          blocked: false
        };
      }
      if (exercise.name.includes('Push-Up')) {
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Flat floor pushes demand 90° extension. Perform on dumbbells or push-up handles.`,
          allowed: true,
          blocked: false
        };
      }
    }

    // 8. ANKLE, ACHILLES, SHIN & CALF INJURIES
    if (
      area.includes('ankle') ||
      area.includes('achilles') ||
      area.includes('calf') ||
      area.includes('shin')
    ) {
      if (
        exercise.name.includes('Box Jump') ||
        exercise.name.includes('Jump') ||
        exercise.name.includes('Running')
      ) {
        return {
          status: 'block',
          badge: 'block',
          badgeClass: 'badge-block',
          reason: `High impact ballistic landing forces stress ${injName}. Swap to low-impact sled pushes or cycling.`,
          allowed: false,
          blocked: true
        };
      }
      if (exercise.name.includes('Calf Raise')) {
        return {
          status: 'modify',
          badge: 'modify',
          badgeClass: 'badge-modify',
          reason: `Perform isometric holds at neutral rather than deep deficit stretches under load.`,
          allowed: true,
          blocked: false
        };
      }
    }
  }

  return {
    status: 'allow',
    badge: 'allow',
    badgeClass: 'badge-allow',
    reason: 'Safe movement pattern. Does not stress currently reported sore spots.',
    allowed: true,
    blocked: false
  };
}
