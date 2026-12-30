import type { BmiCategory, ContentItem, ContentType } from '@/types/models';

export type DemoContentSeed = Omit<ContentItem, 'id' | 'createdAt'>;

type PlanWorkoutBlueprint = {
  titleSuffix: string;
  summaryPrefix: string;
  warmup: string;
  mainSet: Record<BmiCategory, string>;
  cooldown: string;
};

type DayProgram = {
  dayNumber: number;
  focus: string;
  workouts: Record<1 | 2 | 3, PlanWorkoutBlueprint>;
  diets: Record<1 | 2 | 3, Record<BmiCategory, { title: string; description: string; content: string }>>;
  tips: Record<1 | 2 | 3, Record<BmiCategory, { title: string; description: string; content: string }>>;
};

const DAY_PROGRAMS: DayProgram[] = [
  {
    dayNumber: 1,
    focus: 'Foundation & Full-Body Activation',
    workouts: {
      1: {
        titleSuffix: 'Starter Full-Body Mobility & Strength',
        summaryPrefix: 'Beginner-friendly compound movement circuit focused on clean posture and breathing.',
        warmup: '5 min brisk walk or marching in place + 10 arm circles + 10 bodyweight hip hinges.',
        mainSet: {
          underweight:
            '3 rounds (90s rest):\n• Goblet or Bodyweight Squats: 3 × 10 reps (slow 3s lower)\n• Incline Push-Ups: 3 × 8–10 reps\n• Dumbbell or Resistance Band Rows: 3 × 10 reps\n• Glute Bridges: 3 × 12 reps\n• Forearm Plank: 3 × 25s',
          normal:
            '3 rounds (60s rest):\n• Bodyweight Squats: 3 × 15 reps\n• Standard Push-Ups: 3 × 10–12 reps\n• Bent-Over Dumbbell Rows: 3 × 12 reps\n• Reverse Lunges: 3 × 10/leg\n• Forearm Plank: 3 × 35s',
          overweight:
            '3 low-impact rounds (60s rest):\n• Box / Chair Squats: 3 × 12 reps\n• Wall or Elevated Push-Ups: 3 × 10 reps\n• Seated Cable / Band Rows: 3 × 12 reps\n• Step-Back Marches: 3 × 16 total\n• Dead Bug Core Hold: 3 × 20s',
        },
        cooldown: '5 min deep nasal breathing + quad, chest, and hamstring stretches (30s each).',
      },
      2: {
        titleSuffix: 'Pro Upper-Lower Progressive Split',
        summaryPrefix: 'Structured hypertrophy + conditioning session with controlled eccentric tempo.',
        warmup: '6 min incline treadmill walk (3% grade) + scapular pull-ups + world’s greatest stretch (5/side).',
        mainSet: {
          underweight:
            '4 sets (90–120s rest, prioritize progressive load):\n• Barbell/Dumbbell Bench Press: 4 × 8 reps\n• Chest-Supported Row: 4 × 10 reps\n• Romanian Deadlift: 3 × 8–10 reps\n• Overhead Dumbbell Press: 3 × 8–10 reps\n• Hanging Knee Raises: 3 × 12 reps',
          normal:
            '4 sets (60–75s rest):\n• Dumbbell Incline Press: 4 × 10 reps\n• Lat Pulldown or Pull-Ups: 4 × 10 reps\n• Walking Lunges: 3 × 12/leg\n• Lateral Raises: 3 × 15 reps\n• Cable Pallof Press: 3 × 12/side',
          overweight:
            '4 metabolic sets (45–60s rest, joint-friendly):\n• Leg Press (controlled depth): 4 × 12 reps\n• Machine Chest Press: 4 × 12 reps\n• Seated Cable Row: 4 × 12 reps\n• Dumbbell Romanian Deadlift: 3 × 12 reps\n• Farmer’s Carry: 3 × 30m walk',
        },
        cooldown: '8 min zone-2 bike spin + thoracic spine foam rolling.',
      },
      3: {
        titleSuffix: 'Premium Athletic Performance & Supersets',
        summaryPrefix: 'High-efficiency agonist/antagonist supersets with heart-rate conditioning finisher.',
        warmup: '8 min dynamic ramp-up: rowing machine + band pull-aparts + Cossack squats + shoulder CARs.',
        mainSet: {
          underweight:
            'Superset A (90s rest): Barbell Back Squat 4 × 6–8 + Seated Cable Row 4 × 10\nSuperset B (75s rest): Incline Dumbbell Press 4 × 8 + Hammer Curls 3 × 10\nFinisher: 4 min sled push or incline power walk (heavy resistance, low volume to preserve calories).',
          normal:
            'Superset A (60s rest): Front Squat 4 × 8 + Weighted Pull-Ups/Lat Pulldown 4 × 8–10\nSuperset B (60s rest): Dumbbell Bench Press 4 × 10 + Face Pulls 4 × 15\nFinisher: 6 rounds of 20s battle ropes / assault bike + 40s easy spin.',
          overweight:
            'Superset A (60s rest): Trap-Bar or Goblet Squat 4 × 10 + Cable Chest Press 4 × 12\nSuperset B (45s rest): Seated Row 4 × 12 + Step-Ups 3 × 10/leg\nFinisher: 10 min EMOM (Every Minute on the Minute): 40s brisk incline walk / bike + 20s recovery.',
        },
        cooldown: '6 min guided parasympathetic breathing (4s inhale, 6s exhale) + hip flexor release.',
      },
    },
    diets: {
      1: {
        underweight: {
          title: 'Day 1 Basic Surplus Meal Guide',
          description: 'Calorie-dense whole foods to support healthy weight gain without digestive overload.',
          content:
            'Target: +350–450 kcal above maintenance | Protein: ~1.6g/kg\n• Breakfast: 3 whole eggs or paneer bhurji + 2 whole-wheat toasts + 1 banana peanut butter smoothie\n• Lunch: 1.5 cups rice + dal + 150g chicken/tofu/paneer + 1 tsp ghee\n• Snack: Handful of almonds, walnuts & dates + curd\n• Dinner: 2 rotis + mixed sabzi + grilled protein + warm milk before bed',
        },
        normal: {
          title: 'Day 1 Basic Balanced Maintenance Plan',
          description: 'Evenly distributed protein, complex carbs, and micronutrients for steady gym energy.',
          content:
            'Target: Maintenance calories | Protein: ~1.6g/kg\n• Breakfast: Vegetable oats or 2 boiled eggs + 2 multigrain toasts + fruit\n• Lunch: 1 cup brown/white rice or 2 rotis + dal/rajma + 120g paneer/chicken + salad\n• Pre-Workout: 1 apple or banana + black coffee\n• Dinner: Light stir-fry veggies + grilled protein + bowl of curd',
        },
        overweight: {
          title: 'Day 1 Basic Fat-Loss Plate Guide',
          description: 'High-volume, high-fiber meals that keep you full in a gentle calorie deficit.',
          content:
            'Target: -350–450 kcal deficit | Protein: ~1.6g/kg\n• Breakfast: 3 egg whites + 1 whole egg omelette (or moong dal chilla) with spinach\n• Lunch: Large cucumber-tomato-sprout salad first, then 1–2 phulkas + dal + 120g grilled protein\n• Evening Snack: Roasted chana (30g) + green tea\n• Dinner: Vegetable soup + sautéed paneer/tofu/chicken breast (no fried sides)',
        },
      },
      2: {
        underweight: {
          title: 'Day 2/Pro Lean Mass Macro Structure',
          description: 'Timed pre- and post-workout carbs paired with easy-to-digest liquid calories.',
          content:
            'Macros: 25% Protein / 50% Carbs / 25% Healthy Fats\n• Pre-Workout (60m prior): Banana + 1 tbsp honey + 5 soaked almonds\n• Post-Workout: Whey or soy/milk shake + 50g oats\n• Main Meals: Pair complex grains (rice, oats, sweet potato) with paneer, eggs, fish, or soya chunks.\n• Hydration: 3L water + electrolytes during training.',
        },
        normal: {
          title: 'Day 1 Pro Recomposition Meal Plan',
          description: 'Protein-anchored meals around training windows to build lean muscle and stay defined.',
          content:
            'Macros: 30% Protein / 45% Carbs / 25% Fats\n• Meal 1: Greek yogurt/curd parfait with chia seeds, berries & whey/roasted seeds\n• Meal 2: Quinoa or rice bowl with 150g lean protein + roasted veggies\n• Post-Workout: Protein shake + 1 banana\n• Meal 3: 2 jowar/wheat rotis + palak paneer or grilled fish + greens.',
        },
        overweight: {
          title: 'Day 1 Pro High-Satiety Deficit Plan',
          description: 'Smart carb cycling on training days with 35g+ fiber to eliminate cravings.',
          content:
            'Macros: 35% Protein / 35% Carbs / 30% Fats\n• Meal 1: Besan chilla stuffed with 80g grated paneer + mint chutney\n• Pre-Workout: 1 small banana or 4 dates\n• Meal 2 (Post-Workout): 150g chicken/tofu + 100g steamed rice + broccoli\n• Meal 3: High-protein stir-fry (soya/paneer/eggs) with zucchini, bell peppers & olive oil (1 tsp).',
        },
      },
      3: {
        underweight: {
          title: 'Day 1 Premium Hypertrophy Fueling Protocol',
          description: '4-meal performance nutrition with intra-workout hydration and bedtime casein/dairy.',
          content:
            'Precision Surplus Protocol (+500 kcal)\n• 08:00: Oats cooked in whole milk + 1 scoop whey + 1 tbsp peanut butter + banana\n• 13:00: 200g rice + 150g chicken/paneer + avocado/curd + olive oil drizzle\n• 17:30 (Post-Gym): Fast carbs (2 bananas/rice cakes) + 30g protein\n• 21:00: 2 rotis + dal + 100g paneer/eggs\n• 22:30: Warm milk or Greek yogurt for overnight muscle protein synthesis.',
        },
        normal: {
          title: 'Day 1 Premium Athlete Timing Blueprint',
          description: 'Peri-workout carbohydrate partitioning and micronutrient checklist for peak output.',
          content:
            'Athlete Timing Protocol\n• Morning: 30g protein + 10g healthy fats + greens\n• Pre-Training (75m): 40g slow carbs + pinch of pink salt\n• Post-Training (within 60m): 35g fast protein + 50g carbs\n• Evening: Anti-inflammatory dinner (salmon/tofu/paneer, turmeric, leafy greens, magnesium-rich pumpkin seeds).',
        },
        overweight: {
          title: 'Day 1 Premium Metabolic Cut Protocol',
          description: 'Protein-sparing deficit designed to preserve lean muscle while maximizing fat oxidation.',
          content:
            'Precision Cut Protocol (-500 kcal, 140g+ Protein)\n• 08:30: 4 egg whites + 1 whole egg scramble / 120g tofu bhurji + black coffee\n• 13:00: 150g grilled chicken/fish/paneer + 120g cooked quinoa/brown rice + 200g fibrous veggies\n• 17:00: Whey isolate in water + 10 almonds\n• 20:30: Clear broth + 150g lean protein + steamed greens + 1 tsp flax/olive oil.',
        },
      },
    },
    tips: {
      1: {
        underweight: {
          title: 'Day 1 Basic Tip: Track Liquid Calories',
          description: 'Never skip breakfast and use smoothies if solid food feels too filling.',
          content:
            'If your appetite is low, drinking 400–500 calories (milk/soy milk + banana + oats + peanut butter) is far easier on your stomach than forcing extra rice. Consistency over 30 days beats one huge meal.',
        },
        normal: {
          title: 'Day 1 Basic Tip: Master Form Before Weight',
          description: 'Use a 2-second lowering phase on every rep to build tendon strength.',
          content:
            'Film one set from the side on Day 1. Keep your spine neutral, brace your core before every squat or row, and stop 2 reps shy of technical failure.',
        },
        overweight: {
          title: 'Day 1 Basic Tip: Add 6,000 Steps Today',
          description: 'Low-impact daily walking burns fat without spiking hunger or joint stress.',
          content:
            'Take two 15-minute walks after lunch and dinner. Post-meal walking improves insulin sensitivity and accelerates recovery without leaving you exhausted for tomorrow’s workout.',
        },
      },
      2: {
        underweight: {
          title: 'Day 1 Pro Tip: Protect Your Sleep Window',
          description: 'Muscle grows during deep sleep, not while lifting.',
          content:
            'Aim for 7.5–8.5 hours tonight. Growth hormone peaks in the first two sleep cycles; keep screens away 30 minutes before bed and avoid skipping your evening meal.',
        },
        normal: {
          title: 'Day 1 Pro Tip: Log Every Working Set',
          description: 'Progressive overload only works when you track exact reps and weights.',
          content:
            'Write down the weight and reps of every set today. Next week, aim to beat today by just 1 rep or 1–2.5 kg with identical clean form.',
        },
        overweight: {
          title: 'Day 1 Pro Tip: Protein First at Every Meal',
          description: 'Eat your protein and salad before touching refined carbs.',
          content:
            'Starting each meal with 25–35g of protein and fibrous vegetables triggers satiety hormones faster, naturally reducing total calorie intake by 15–20% without feeling deprived.',
        },
      },
      3: {
        underweight: {
          title: 'Day 1 Premium Tip: Limit Excess Cardio',
          description: 'Keep conditioning brief so your calorie surplus fuels muscle gain.',
          content:
            'Skip long steady-state running this month. Stick to 5–8k daily steps for heart health and direct 100% of your energy toward heavy compound lifts and recovery.',
        },
        normal: {
          title: 'Day 1 Premium Tip: Intra-Set Breathing & Bracing',
          description: 'Use the 360-degree diaphragmatic brace for heavier lifts.',
          content:
            'Before descending on squats or deadlifts, inhale into your belly and obliques (not your chest), brace as if expecting a light punch, complete the rep, and reset at the top.',
        },
        overweight: {
          title: 'Day 1 Premium Tip: Weekly Rolling Weight Average',
          description: 'Ignore single-day scale fluctuations from water and sodium.',
          content:
            'Weigh yourself every morning after using the restroom and take the 7-day average. Water retention after a hard leg session can mask 0.5–1 kg of real fat loss.',
        },
      },
    },
  },
  {
    dayNumber: 2,
    focus: 'Upper Body Pull, Core Stability & Recovery',
    workouts: {
      1: {
        titleSuffix: 'Starter Back, Shoulders & Core',
        summaryPrefix: 'Posture-fixing pulling session with anti-rotation core stability.',
        warmup: '5 min brisk arm-swing walk + cat-cow mobility (10 reps) + band pull-aparts (15 reps).',
        mainSet: {
          underweight:
            '3 sets (90s rest):\n• One-Arm Dumbbell Row: 3 × 10/side\n• Seated Dumbbell Shoulder Press: 3 × 10\n• Lat Pulldown or Assisted Pull-Up: 3 × 10\n• Dumbbell Bicep Curls: 2 × 12\n• Side Plank: 2 × 20s/side',
          normal:
            '3 sets (60s rest):\n• Bent-Over Barbell/Dumbbell Row: 3 × 12\n• Arnold Press: 3 × 10\n• Lat Pulldown: 3 × 12\n• Face Pulls: 3 × 15\n• Bicycle Crunches: 3 × 16 total',
          overweight:
            '3 low-impact sets (60s rest):\n• Chest-Supported Machine Row: 3 × 12\n• Seated Dumbbell Press: 3 × 12\n• Lat Pulldown (wide grip): 3 × 12\n• Band Pull-Aparts: 3 × 15\n• Bird-Dog Hold: 3 × 10/side',
        },
        cooldown: '5 min child’s pose + doorway chest stretch + neck side releases.',
      },
      2: {
        titleSuffix: 'Pro Posterior Chain & Pull Density',
        summaryPrefix: 'Balanced back thickness, rear-delt health, and unilateral leg accessory work.',
        warmup: '6 min rower or brisk walk + scapular wall slides + thoracic rotations.',
        mainSet: {
          underweight:
            '4 sets (90s rest):\n• Weighted or Strict Pull-Ups / Pulldown: 4 × 8\n• Chest-Supported T-Bar / DB Row: 4 × 10\n• Bulgarian Split Squats: 3 × 8/leg\n• EZ-Bar Curls: 3 × 10\n• Cable Woodchoppers: 3 × 12/side',
          normal:
            '4 sets (60s rest):\n• Wide-Grip Lat Pulldown: 4 × 10\n• Single-Arm Cable Row: 4 × 12/arm\n• Step-Ups (knee drive): 3 × 10/leg\n• Rear Delt Flyes: 3 × 15\n• Hanging Leg Raises: 3 × 12',
          overweight:
            '4 sets (45–60s rest):\n• Seated Cable Row: 4 × 12\n• Neutral-Grip Pulldown: 4 × 12\n• Glute-Bridge March: 3 × 16\n• Rope Face Pulls: 3 × 15\n• 12 min steady incline treadmill walk (5–7% grade)',
        },
        cooldown: '5 min lat stretch on rack + hamstring stretch.',
      },
      3: {
        titleSuffix: 'Premium Hypertrophy Pull & Conditioning',
        summaryPrefix: 'Mechanical drop-sets and posterior chain power for upper-back density.',
        warmup: '8 min ski-erg / rowing + shoulder dislocates + dead-hang decompression (2 × 25s).',
        mainSet: {
          underweight:
            '• Pendlay or Barbell Row: 4 × 6–8 (heavy)\n• Neutral-Grip Pull-Down: 4 × 8–10\n• Single-Arm DB Row (straps optional): 3 × 10/side\n• Incline Dumbbell Curl + Overhead Tricep Ext Superset: 3 × 10 each',
          normal:
            '• Weighted Pull-Ups / Rack Chins: 4 × 8\n• Meadows Row or Seal Row: 4 × 10\n• Straight-Arm Pulldown + Face Pull Superset: 3 × 15 each\n• Finisher: 1,000m Row for steady negative split pace.',
          overweight:
            '• Chest-Supported Row: 4 × 12\n• Lat Pulldown (drop set on final set): 4 × 12\n• Kettlebell Swing or Hip Thrust: 4 × 15\n• Finisher: 12 min incline intervals (60s brisk 8% grade / 60s flat 2%).',
        },
        cooldown: '6 min upper-trap & forearm stretch + nasal box breathing.',
      },
    },
    diets: {
      1: {
        underweight: {
          title: 'Day 2 Basic Calorie-Boost Breakfast & Shake',
          description: 'Adding 400 effortless calories via nutrient-dense snacks and shakes.',
          content:
            'Today’s Upgrade: Add a mid-afternoon calorie shake (300ml milk, 1 banana, 2 tbsp roasted peanuts/peanut butter, 30g oats). Keep salt and hydration high.',
        },
        normal: {
          title: 'Day 2 Basic Whole-Food Hydration Plan',
          description: 'Maintaining steady protein across 3 main meals + 1 recovery snack.',
          content:
            'Target 30g protein per meal. Swap sugary drinks for buttermilk (chaas), lemon water, or black coffee, and fill half your lunch plate with colorful vegetables.',
        },
        overweight: {
          title: 'Day 2 Basic Hidden-Calorie Audit',
          description: 'Cutting liquid sugars, extra cooking oil, and mindless evening snacks.',
          content:
            'Measure cooking oil (max 2–3 tsp/day). Replace biscuits/namkeen at tea time with cucumber slices, roasted makhana (25g), or a boiled egg.',
        },
      },
      2: {
        underweight: {
          title: 'Day 2 Pro Post-Workout Recovery Plate',
          description: 'Fast-absorbing carbs + leucine-rich protein within 60 minutes of training.',
          content:
            'Post-Workout: 150g white rice + 150g chicken/fish/paneer or 1.5 scoops whey + 2 bananas. Add 1 tsp olive oil or ghee to dinner for easy surplus.',
        },
        normal: {
          title: 'Day 2 Pro Micronutrient & Fiber Balance',
          description: 'Supporting gut health and recovery with fermented foods and omega-3s.',
          content:
            'Include 1 bowl of probiotic curd/kefir, 1 tbsp flax or chia seeds, and at least 250g fibrous greens alongside your 120–150g protein portions.',
        },
        overweight: {
          title: 'Day 2 Pro Evening Craving Control',
          description: 'High-protein dinner layout that keeps nighttime hunger away.',
          content:
            'Dinner Focus: 180g grilled paneer/tofu/chicken + stir-fried broccoli, beans & mushrooms + warm herbal tea 45 min before sleep.',
        },
      },
      3: {
        underweight: {
          title: 'Day 2 Premium Creatine & Electrolyte Fueling',
          description: 'Supporting ATP regeneration and cellular hydration during heavy lifts.',
          content:
            'Optional Evidence-Based Support: 3–5g creatine monohydrate daily with your post-workout meal + 3.5L water. Never train fasted—have 35g carbs 45 min prior.',
        },
        normal: {
          title: 'Day 2 Premium Anti-Inflammatory Recovery Menu',
          description: 'Polyphenol-rich berries, turmeric, ginger, and lean protein for rapid recovery.',
          content:
            'Lunch: Grilled protein bowl + turmeric rice + spinach + cherry tomatoes.\nDinner: Miso/clear veggie soup + protein + roasted sweet potato.',
        },
        overweight: {
          title: 'Day 2 Premium Carb-Timing Cut',
          description: 'Concentrating carbohydrates strictly around your workout window.',
          content:
            'Keep breakfast high-protein/low-carb (eggs/tofu + greens), place your rice/oats/fruit around your gym session, and keep dinner ultra-clean protein + fiber.',
        },
      },
    },
    tips: {
      1: {
        underweight: {
          title: 'Day 2 Basic Tip: Eat Every 3–4 Hours',
          description: 'Four smaller meals beat two giant meals for consistent weight gain.',
          content:
            'Set two phone reminders between lunch and dinner so you never accidentally go 6+ hours without fueling your recovery.',
        },
        normal: {
          title: 'Day 2 Basic Tip: Pull With Your Elbows',
          description: 'Think of driving your elbows behind you on rows to engage your lats.',
          content:
            'If your biceps fatigue before your back on rows or pulldowns, lighten the grip slightly (thumbless hook) and pull through your elbows.',
        },
        overweight: {
          title: 'Day 2 Basic Tip: Sleep Beats Late-Night Scrolling',
          description: 'Poor sleep raises ghrelin (hunger hormone) by up to 20% the next day.',
          content:
            'Charge your phone across the room tonight. Getting 7+ hours of sleep makes sticking to your diet twice as effortless tomorrow.',
        },
      },
      2: {
        underweight: {
          title: 'Day 2 Pro Tip: Control the Eccentric',
          description: 'Lower weights in 2–3 seconds to trigger stronger hypertrophy signals.',
          content:
            'Do not drop the bar or dumbbells quickly. The lowering phase causes micro-tension that drives lean mass growth when paired with your calorie surplus.',
        },
        normal: {
          title: 'Day 2 Pro Tip: Mind Your Posture Between Sets',
          description: 'Avoid slouching over your phone during rest periods.',
          content:
            'Stand tall, breathe slowly through your nose during 60s rest intervals, and let your heart rate drop cleanly before the next working set.',
        },
        overweight: {
          title: 'Day 2 Pro Tip: Never Drink Your Calories',
          description: 'Swap juices, sugary coffees, and sodas for zero-calorie hydration.',
          content:
            'One sweet latte or packaged juice can quietly erase 250–350 calories of hard gym work. Stick to black coffee, green tea, or sparkling lemon water.',
        },
      },
      3: {
        underweight: {
          title: 'Day 2 Premium Tip: Grip Strength & Lifting Straps',
          description: 'Use straps only on your heaviest back sets after warming up raw.',
          content:
            'Train your forearms raw on warm-ups, then use straps on top heavy row sets so grip fatigue never limits your back development.',
        },
        normal: {
          title: 'Day 2 Premium Tip: Active Recovery Mobility',
          description: '10 minutes of thoracic rotation unlocks safer overhead pressing.',
          content:
            'Tight mid-back muscles force your lower back to arch during overhead presses. Spend 3 minutes doing foam-roller thoracic extensions before upper sessions.',
        },
        overweight: {
          title: 'Day 2 Premium Tip: NEAT Is Your Secret Weapon',
          description: 'Non-Exercise Activity Thermogenesis accounts for more burn than cardio.',
          content:
            'Stand during phone calls, take stairs, and hit 8,500+ steps today. High daily NEAT prevents your metabolism from slowing down during a fat-loss phase.',
        },
      },
    },
  },
  {
    dayNumber: 3,
    focus: 'Lower Body Power, Core & Conditioning',
    workouts: {
      1: {
        titleSuffix: 'Starter Legs, Glutes & Core Flow',
        summaryPrefix: 'Knee-friendly lower body strength to build base endurance and joint stability.',
        warmup: '5 min cycling or brisk walk + 10 hip circles/leg + 10 bodyweight calf raises.',
        mainSet: {
          underweight:
            '3 sets (90s rest):\n• Goblet Squat: 3 × 10\n• Dumbbell Romanian Deadlift: 3 × 10\n• Static Split Squat: 3 × 8/leg\n• Standing Calf Raises: 3 × 15\n• Plank Hold: 3 × 30s',
          normal:
            '3 sets (60s rest):\n• Goblet Squat: 3 × 12\n• Dumbbell RDL: 3 × 12\n• Alternating Lunges: 3 × 10/leg\n• Calf Raises: 3 × 15\n• Russian Twists: 3 × 20 total',
          overweight:
            '3 sets (60s rest):\n• Leg Press (feet shoulder-width): 3 × 12\n• Hamstring Curl Machine: 3 × 12\n• Glute Bridge: 3 × 15\n• Seated Calf Raises: 3 × 15\n• Wall Sit: 3 × 25s',
        },
        cooldown: '5 min pigeon stretch + hamstring floor stretch + calf stretch.',
      },
      2: {
        titleSuffix: 'Pro Lower Body & Metabolic Finisher',
        summaryPrefix: 'Quad, hamstring, and glute strength followed by controlled conditioning.',
        warmup: '6 min bike + ankle dorsiflexion pulses + 10 bodyweight squats with pause.',
        mainSet: {
          underweight:
            '4 sets (2 min rest):\n• Barbell or Hack Squat: 4 × 8\n• Romanian Deadlift: 4 × 8–10\n• Leg Extension: 3 × 12\n• Seated Leg Curl: 3 × 12\n• Standing Calf Raise: 4 × 12',
          normal:
            '4 sets (75s rest):\n• Barbell Squat or Leg Press: 4 × 10\n• Dumbbell RDL: 4 × 10\n• Bulgarian Split Squat: 3 × 10/leg\n• Lying Leg Curl: 3 × 12\n• Ab Wheel or Plank Walkouts: 3 × 10',
          overweight:
            '4 sets (60s rest):\n• Goblet Box Squat: 4 × 12\n• Cable Pull-Through or RDL: 4 × 12\n• Step-Ups (low box): 3 × 10/leg\n• Seated Leg Curl: 3 × 15\n• 10 min steady elliptical or brisk incline walk',
        },
        cooldown: '6 min foam roll quads, IT band & glutes.',
      },
      3: {
        titleSuffix: 'Premium Athletic Leg Power & HIIT',
        summaryPrefix: 'Heavy primary lower-body work paired with low-impact anaerobic intervals.',
        warmup: '8 min incline walk + glute activation band walks + pause goblet squats.',
        mainSet: {
          underweight:
            '• Back Squat: 4 × 6 (heavy, 2 min rest)\n• Barbell RDL: 4 × 8\n• Walking Lunges: 3 × 10/leg\n• Leg Curl + Calf Raise Superset: 3 × 12 each',
          normal:
            '• Back Squat or Front Squat: 4 × 8\n• Barbell Hip Thrust: 4 × 10\n• Leg Extension + Leg Curl Superset: 3 × 12 each\n• Finisher: 8 × (15s hard bike sprint / 45s easy pedal).',
          overweight:
            '• Leg Press: 4 × 12\n• Hip Thrust or Glute Bridge: 4 × 12\n• Seated Leg Curl + Calf Raise Superset: 3 × 15 each\n• Finisher: 12 min EMOM Assault Bike / Row (35s steady effort / 25s rest).',
        },
        cooldown: '6 min deep breathing + couch stretch (hip flexors).',
      },
    },
    diets: {
      1: {
        underweight: {
          title: 'Day 3 Basic Leg-Day Fueling',
          description: 'Extra complex carbs before leg training to prevent dizziness and maximize output.',
          content:
            'Have 2 boiled potatoes or 1 cup cooked oats + milk 60–90 minutes before leg day. Replenish with rice, dal, and 150g protein afterward.',
        },
        normal: {
          title: 'Day 3 Basic Pre-Leg Hydration & Salt',
          description: 'Electrolytes + carbs to sustain focus through lower-body sets.',
          content:
            'Drink 500ml water with a pinch of salt and lemon 30 min pre-workout. Aim for 30g+ protein at lunch and dinner.',
        },
        overweight: {
          title: 'Day 3 Basic Smart Carb Portioning',
          description: 'Place your largest carb serving right after leg day rather than late at night.',
          content:
            'Eat a light protein breakfast, train legs, then have your measured 1 cup rice or 2 rotis + protein + salad for your post-workout meal.',
        },
      },
      2: {
        underweight: {
          title: 'Day 3 Pro High-Energy Surplus Menu',
          description: 'Sustaining heavy leg-day recovery with calorie-dense whole foods.',
          content:
            'Leg days burn extra energy—add 1 extra chapati or 50g rice plus 1 tbsp peanut butter or 30g mixed nuts today to keep your surplus intact.',
        },
        normal: {
          title: 'Day 3 Pro Recovery & Glycogen Replenishment',
          description: 'Balanced 3:1 carb-to-protein post-workout meal after leg training.',
          content:
            'Post-Workout: 150g grilled chicken/tofu/paneer + 180g cooked rice/sweet potato + steamed veggies. Evening: curd + seeds.',
        },
        overweight: {
          title: 'Day 3 Pro Volume Eating Blueprint',
          description: '400g+ low-calorie vegetables to stay completely full on a deficit.',
          content:
            'Pair lean proteins with high-volume greens (spinach, zucchini, cauliflower rice, cucumber, cabbage) so every plate looks abundant under 450 kcal.',
        },
      },
      3: {
        underweight: {
          title: 'Day 3 Premium Hardgainer Recovery Stack',
          description: 'Full-day 3,000+ kcal template with zero junk food.',
          content:
            'Breakfast: 3 eggs + 2 toasts + shake\nLunch: 220g rice + 160g chicken/paneer + dal\nSnack: Banana + whey + 30g cashews\nDinner: 3 rotis + sabzi + curd + 1 tsp ghee.',
        },
        normal: {
          title: 'Day 3 Premium Performance Carb Refill',
          description: 'Restoring muscle glycogen after heavy squats and intervals.',
          content:
            'Prioritize clean starches (potatoes, rice, oats, bananas) around training, keeping saturated fats low post-workout for faster digestion.',
        },
        overweight: {
          title: 'Day 3 Premium High-Protein Leg Day Cut',
          description: '150g protein target with electrolyte support to curb post-leg cravings.',
          content:
            'After intense leg workouts, thirst often masquerades as sugar cravings. Drink 750ml electrolyte water first, then eat a 40g protein meal.',
        },
      },
    },
    tips: {
      1: {
        underweight: {
          title: 'Day 3 Basic Tip: Knee Tracking Over Toes',
          description: 'Push your knees gently outward in line with your toes on squats.',
          content:
            'Never let your knees cave inward when standing up from a squat. Screw your feet into the floor to engage your glutes cleanly.',
        },
        normal: {
          title: 'Day 3 Basic Tip: Full Range of Motion',
          description: 'Controlled depth builds stronger knees than heavy half-reps.',
          content:
            'Drop the ego weight by 15% if needed and squat to comfortable parallel depth with a 1-second pause at the bottom.',
        },
        overweight: {
          title: 'Day 3 Basic Tip: Flat Shoes for Leg Day',
          description: 'Avoid squishy running shoes during squats and leg presses.',
          content:
            'Thick foam soles make your ankles wobble under load. Use flat trainers or cross-training shoes for stable foot pressure.',
        },
      },
      2: {
        underweight: {
          title: 'Day 3 Pro Tip: Hinge From the Hips on RDL',
          description: 'Push hips backward rather than bending your lower back.',
          content:
            'Keep the dumbbells or barbell sliding close to your thighs and stop the descent as soon as your hips stop moving backward.',
        },
        normal: {
          title: 'Day 3 Pro Tip: Tempo & Rest Discipline',
          description: 'Time your 75-second rests with a stopwatch to keep density high.',
          content:
            'Unplanned 4-minute phone breaks kill workout intensity. Use a timer between sets to finish in under 50 minutes.',
        },
        overweight: {
          title: 'Day 3 Pro Tip: Listen to Joint vs Muscle Burn',
          description: 'Muscle fatigue is productive; sharp joint pain means adjust stance.',
          content:
            'Adjust toe angle slightly outward (10–20°) on squats or leg presses if your hips pinch at the bottom.',
        },
      },
      3: {
        underweight: {
          title: 'Day 3 Premium Tip: Warm-Up Ramp Sets',
          description: 'Use 2–3 light ramp sets before your top working squat weight.',
          content:
            'Example: empty bar × 10 → 50% × 6 → 75% × 3 → working sets. Never jump straight to heavy load cold.',
        },
        normal: {
          title: 'Day 3 Premium Tip: Contrast & Step Recovery',
          description: 'Walk 10 minutes tomorrow to flush leg-day soreness (DOMS).',
          content:
            'Complete bed rest makes leg soreness worse. Light movement increases blood flow and clears metabolic byproducts faster.',
        },
        overweight: {
          title: 'Day 3 Premium Tip: Weekend Meal Strategy',
          description: 'Plan your higher-calorie social meal around your toughest leg workout.',
          content:
            'Eating slightly more carbs on leg day channels energy straight into depleted muscle glycogen rather than fat storage.',
        },
      },
    },
  },
  {
    dayNumber: 7,
    focus: 'Week 1 Checkpoint, Mobility & Conditioning',
    workouts: {
      1: {
        titleSuffix: 'Week 1 Active Recovery & Core Check',
        summaryPrefix: 'Light full-body flow to lock in Week 1 momentum without burnout.',
        warmup: '5 min easy walk + gentle neck, shoulder & ankle rolls.',
        mainSet: {
          underweight:
            '2–3 easy flow rounds:\n• World’s Greatest Stretch: 5/side\n• Bodyweight Squat (pause 2s): 2 × 10\n• Scapular Push-Ups: 2 × 12\n• Dead Bug: 3 × 10/side\n• 15 min relaxed outdoor walk',
          normal:
            '3 flow rounds:\n• Inchworm to Push-Up: 3 × 6\n• Cossack Squat: 3 × 6/side\n• Superman Hold: 3 × 20s\n• Plank Shoulder Taps: 3 × 16\n• 20 min brisk Zone-2 walk',
          overweight:
            '3 joint-friendly rounds:\n• Marching High-Knees (low impact): 3 × 30s\n• Glute Bridge: 3 × 15\n• Band Pull-Aparts: 3 × 15\n• Bird-Dog: 3 × 10/side\n• 25 min brisk walk (conversational pace)',
        },
        cooldown: '8 min full-body static stretch + hydration check.',
      },
      2: {
        titleSuffix: 'Week 1 Pro Conditioning & Weak-Point Reset',
        summaryPrefix: 'Zone-2 aerobic base + core endurance + shoulder/hip mobility audit.',
        warmup: '5 min light spin + thoracic twists + hip openers.',
        mainSet: {
          underweight:
            '• Face Pulls: 3 × 15\n• Calf Raises: 3 × 15\n• Hanging Knee Raises: 3 × 12\n• 20 min Zone-2 incline walk (keep HR 120–135 bpm so surplus stays intact).',
          normal:
            '• 25 min Zone-2 Cardio (run/bike/row at conversational pace)\n• Core Circuit (3 rounds): Pallof Press × 12/side + Side Plank × 30s/side + Back Extensions × 12.',
          overweight:
            '• 30 min Zone-2 Incline Walk or Elliptical (HR 125–140 bpm)\n• Core & Posture (3 rounds): Suitcase Carry 30m/side + Dead Bug × 12 + Face Pulls × 15.',
        },
        cooldown: '8 min foam rolling & deep breathing.',
      },
      3: {
        titleSuffix: 'Week 1 Premium Deload & Performance Review',
        summaryPrefix: 'Aerobic recovery, weak-link accessories, and readiness calibration for Week 2.',
        warmup: '6 min rower + band dislocates + 90/90 hip switches.',
        mainSet: {
          underweight:
            '• Rear Delt Cable Fly: 3 × 15\n• Tibialis & Calf Supersets: 3 × 15\n• Ab Wheel Rollouts: 3 × 10\n• 15 min light incline walk + 10 min mobility.',
          normal:
            '• 30 min Zone-2 Erg/Treadmill + 4 × 15s crisp strides/sprints\n• Weak-Point Circuit: Rear Delts 3 × 15 + External Rotations 3 × 12 + Copenhagen Planks 3 × 20s/side.',
          overweight:
            '• 35 min Zone-2 Multi-Modality (15m incline walk + 10m bike + 10m row)\n• Core & Stability: Farmer’s Carry 4 × 35m + Bird-Dog 3 × 12/side + Band Pull-Aparts 3 × 20.',
        },
        cooldown: '10 min parasympathetic recovery + Week 2 target setting.',
      },
    },
    diets: {
      1: {
        underweight: {
          title: 'Day 7 Basic Weekly Weight & Meal Review',
          description: 'Checking weekly scale trend and prepping staples for Week 2.',
          content:
            'Check your morning weight. Aim for +0.25 to +0.5 kg per week. Batch-boil eggs, soak almonds, and stock oats & bananas for an effortless Week 2.',
        },
        normal: {
          title: 'Day 7 Basic Sunday Prep Guide',
          description: 'Prep 2 protein sources and chopped veggies for busy weekdays.',
          content:
            'Marinate chicken/paneer/tofu ahead of Monday and wash salad greens. Consistent meal prep eliminates impulsive takeout.',
        },
        overweight: {
          title: 'Day 7 Basic Weekly Deficit Check-In',
          description: 'Evaluate hunger, energy, and kitchen environment for Week 2.',
          content:
            'Clear high-calorie trigger snacks out of sight and keep pre-portioned fruits, curd, and roasted chana front and center in the kitchen.',
        },
      },
      2: {
        underweight: {
          title: 'Day 7 Pro Surplus Adjustment Protocol',
          description: 'Fine-tuning +150 kcal if your weekly weight stayed flat.',
          content:
            'If your 7-day average weight did not move up by at least 0.2 kg, add 1 tbsp peanut butter or 1 extra cup of cooked rice/oats starting tomorrow.',
        },
        normal: {
          title: 'Day 7 Pro Recomp Meal Prep System',
          description: 'Structuring 5 weekday lunches under 15 minutes total prep.',
          content:
            'Prepare 1 base grain (rice/quinoa), 2 lean proteins, and 2 roasted veggies so weekday lunches take 3 minutes to assemble.',
        },
        overweight: {
          title: 'Day 7 Pro Fat-Loss Calibration',
          description: 'How to handle Week 1 plateaus cleanly without crash dieting.',
          content:
            'If your 7-day average dropped 0.4–0.8 kg, change nothing! Only trim 100–150 kcal or add 1,500 daily steps if two full weeks show zero change.',
        },
      },
      3: {
        underweight: {
          title: 'Day 7 Premium Biofeedback & Digestion Review',
          description: 'Optimizing meal spacing and digestive enzymes/fiber for clean bulk.',
          content:
            'Ensure 25–30g fiber daily alongside your surplus so digestion stays smooth. Spread protein evenly across 4–5 feedings.',
        },
        normal: {
          title: 'Day 7 Premium Week 2 Macro Periodization',
          description: 'Aligning higher carb days with heavy lower/upper sessions.',
          content:
            'Schedule +40g carbs on heavy compound days (Days 1, 3, 5) and +15g healthy fats on lower-volume conditioning days (Day 7).',
        },
        overweight: {
          title: 'Day 7 Premium Refeed vs Diet Adherence',
          description: 'Keeping metabolic rate and training intensity high into Week 2.',
          content:
            'Hit your protein floor (1.8g/kg lean mass target) today even on recovery cardio days. Pair high-volume salads with clean lean protein.',
        },
      },
    },
    tips: {
      1: {
        underweight: {
          title: 'Day 7 Basic Tip: Celebrate Week 1 Consistency',
          description: 'Seven days of showing up builds the habit loop for the next 23 days.',
          content:
            'Take a quick progress note today—strength on Day 1 lifts, energy levels, and sleep quality. Small daily wins compound rapidly.',
        },
        normal: {
          title: 'Day 7 Basic Tip: Active Rest Over Total Inactivity',
          description: 'Keep moving gently on Day 7 so Monday feels sharp.',
          content:
            'A 20-minute outdoor walk and 10 minutes of stretching keeps joints lubricated without taxing your central nervous system.',
        },
        overweight: {
          title: 'Day 7 Basic Tip: Measure Waist Every 2 Weeks',
          description: 'Clothes fit and waist inches often change faster than the scale.',
          content:
            'Use a measuring tape around your navel first thing in the morning alongside scale weight—recomposition often shrinks your waist even when water fluctuates.',
        },
      },
      2: {
        underweight: {
          title: 'Day 7 Pro Tip: Set Week 2 Lift Targets',
          description: 'Pick 2 key compound lifts to beat by 1–2 reps next week.',
          content:
            'Review your Week 1 workout notes tonight and circle your top 2 lifts (e.g., Row and Squat) to progress cleanly in Week 2.',
        },
        normal: {
          title: 'Day 7 Pro Tip: Deload Mental Stress Too',
          description: 'High cortisol slows recovery just as much as poor sleep.',
          content:
            'Spend 15 minutes outdoors without headphones today. Lowering daily stress improves training performance on Monday.',
        },
        overweight: {
          title: 'Day 7 Pro Tip: Plan Next Week’s Gym Slots Now',
          description: 'Put your 4–5 workouts into your calendar like non-negotiable appointments.',
          content:
            'People who decide their exact gym time on Sunday evening are twice as likely to complete all sessions during busy weekdays.',
        },
      },
      3: {
        underweight: {
          title: 'Day 7 Premium Tip: Joint Prep & Grip Longevity',
          description: 'Keep elbows and wrists healthy as weights climb in Week 2.',
          content:
            'Spend 3 minutes doing wrist stretches and light band curls on recovery days to keep tendons resilient under heavier pressing.',
        },
        normal: {
          title: 'Day 7 Premium Tip: Audit Your Recovery Score',
          description: 'Rate sleep, soreness, and motivation 1–5 before starting Week 2.',
          content:
            'If sleep and energy are 4+/5, push Week 2 weights up 2.5%. If fatigued, keep the same weights and sharpen rep tempo.',
        },
        overweight: {
          title: 'Day 7 Premium Tip: Consistency Beats Perfection',
          description: 'One imperfect meal never ruins progress—quitting for 3 days does.',
          content:
            'If a social dinner runs slightly over calories, simply return to your normal breakfast and step target the very next morning—never starve yourself to compensate.',
        },
      },
    },
  },
];

const PLAN_NAMES: Record<1 | 2 | 3, string> = {
  1: 'Basic',
  2: 'Pro',
  3: 'Premium',
};

const BMI_LABELS: Record<BmiCategory, string> = {
  underweight: 'Underweight',
  normal: 'Normal BMI',
  overweight: 'Overweight',
};

export function buildDemoContentCatalog(): DemoContentSeed[] {
  const items: DemoContentSeed[] = [];
  const levels: (1 | 2 | 3)[] = [1, 2, 3];
  const categories: BmiCategory[] = ['underweight', 'normal', 'overweight'];

  for (const day of DAY_PROGRAMS) {
    for (const planLevel of levels) {
      const workoutSpec = day.workouts[planLevel];

      for (const bmiCategory of categories) {
        // 1. Workout
        items.push({
          title: `Day ${day.dayNumber} ${PLAN_NAMES[planLevel]} Workout: ${workoutSpec.titleSuffix} (${BMI_LABELS[bmiCategory]})`,
          description: `${day.focus} — ${workoutSpec.summaryPrefix}`,
          content: `Focus: ${day.focus}\nPlan Tier: ${PLAN_NAMES[planLevel]} (Level ${planLevel})\nBMI Target: ${BMI_LABELS[bmiCategory]}\n\nWARM-UP\n${workoutSpec.warmup}\n\nMAIN WORKOUT\n${workoutSpec.mainSet[bmiCategory]}\n\nCOOL-DOWN\n${workoutSpec.cooldown}`,
          type: 'workout',
          planLevel,
          dayNumber: day.dayNumber,
          bmiCategory,
        });

        // 2. Diet
        const dietSpec = day.diets[planLevel][bmiCategory];
        items.push({
          title: `${dietSpec.title} (${BMI_LABELS[bmiCategory]})`,
          description: dietSpec.description,
          content: dietSpec.content,
          type: 'diet',
          planLevel,
          dayNumber: day.dayNumber,
          bmiCategory,
        });

        // 3. Tip
        const tipSpec = day.tips[planLevel][bmiCategory];
        items.push({
          title: `${tipSpec.title} (${BMI_LABELS[bmiCategory]})`,
          description: tipSpec.description,
          content: tipSpec.content,
          type: 'tip',
          planLevel,
          dayNumber: day.dayNumber,
          bmiCategory,
        });
      }
    }
  }

  return items;
}

export function buildDemoContentSignature(item: {
  dayNumber: number;
  planLevel: number;
  bmiCategory: BmiCategory;
  type: ContentType;
  title: string;
}): string {
  return `${item.dayNumber}|${item.planLevel}|${item.bmiCategory}|${item.type}|${item.title.trim().toLowerCase()}`;
}
