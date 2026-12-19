// Starter exercise library. IDs are stable so the library can be extended later.
// `tags` marks recovery exercises usable as 'warmup' and/or 'cooldown'.

const e = (id, name, category, o) => ({
  id: `ex-${id}`,
  name,
  category,
  description: o.description,
  instructions: o.instructions,
  defaultDurationSeconds: o.seconds,
  defaultRepetitions: o.reps ?? null,
  difficulty: o.difficulty,
  intensity: o.intensity,
  equipment: o.equipment,
  videoUrl: null,
  safetyNotes: o.safety,
  tags: o.tags || [],
  isCustom: false,
  isActive: true,
});

const BW = ['bodyweight'];
const SH = ['shinai'];
const FIT = ['fitness'];

export const SEED_EXERCISES = [
  // ---- Footwork ----
  e('okuri-ashi', 'Okuri-ashi (basic)', 'footwork', {
    description: 'Basic kendo footwork: the leading foot moves first, the trailing foot follows.',
    instructions: 'Hold kamae without a shinai. Move forward and back along a line, right foot leading, left heel slightly raised. Keep hips level and the upper body still. Count one length as one rep.',
    seconds: 180, reps: 10, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Keep knees soft and tracking over the toes. Stop if you feel knee or ankle pain.',
  }),
  e('suri-ashi', 'Suri-ashi (gliding steps)', 'footwork', {
    description: 'Smooth gliding steps with feet close to the floor.',
    instructions: 'Slide the feet along the floor without lifting them. Keep the head level and the movement quiet. Practise forward, backward, left and right.',
    seconds: 180, reps: 10, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Use a smooth floor or socks only if the surface is safe; avoid slippery surfaces.',
  }),
  e('fumikomi', 'Fumikomi-ashi practice', 'footwork', {
    description: 'The stamping step used with strikes; builds timing and leg drive.',
    instructions: 'Step forward with a controlled stamp, landing flat and bringing the trailing foot up quickly. Start gently and build force gradually. Count each stamp as one rep.',
    seconds: 120, reps: 15, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Land flat-footed, never on the heel alone. Reduce force on hard floors and stop if heels or shins hurt.',
  }),
  e('footwork-combo', 'Footwork combination', 'footwork', {
    description: 'Okuri-ashi, fumikomi and hiki-ashi (backward step) linked together.',
    instructions: 'Advance with okuri-ashi, finish with a fumikomi step, then retreat with hiki-ashi. Rest briefly between rounds. One round is one rep.',
    seconds: 240, reps: 8, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Keep a clear space behind you when moving backward.',
  }),

  // ---- Kendo technique ----
  e('joge-buri', 'Joge-buri (up-down swings)', 'technique', {
    description: 'Large, slow shinai swings from overhead to the level of the opponent\'s eyes.',
    instructions: 'Swing the shinai fully overhead and down to chudan height with relaxed shoulders. Focus on a straight line and smooth hands. One up-down swing is one rep.',
    seconds: 180, reps: 50, difficulty: 1, intensity: 1, equipment: SH,
    safety: 'Check there is clear space above and around you. Stop if shoulders, elbows or wrists hurt.',
  }),
  e('zenshin-kotai', 'Zenshin-kotai suburi', 'technique', {
    description: 'Forward and backward swings combined with footwork.',
    instructions: 'Swing and step forward, then swing and step back in rhythm. Keep the strike and the step in sync. One forward-and-back pair is one rep.',
    seconds: 180, reps: 30, difficulty: 2, intensity: 2, equipment: SH,
    safety: 'Keep wrists relaxed and avoid gripping too tightly. Clear the space behind you.',
  }),
  e('haya-suburi', 'Haya-suburi (fast swings)', 'technique', {
    description: 'Rapid continuous swings for speed, rhythm and stamina.',
    instructions: 'Swing the shinai in a compact, fast rhythm, striking men and sayu-men alternately. Keep form clean as you speed up. One swing is one rep.',
    seconds: 180, reps: 60, difficulty: 2, intensity: 3, equipment: SH,
    safety: 'Demanding on shoulders and forearms. Stop when form degrades and rest if you feel pain.',
  }),
  e('men-strike', 'Men strikes with footwork', 'technique', {
    description: 'Solo men-uchi practice with full footwork.',
    instructions: 'Step in and strike men at the target height, finishing with a stamp and good posture. Reset between each strike. One strike is one rep.',
    seconds: 240, reps: 30, difficulty: 2, intensity: 2, equipment: SH,
    safety: 'Check ceiling height and surroundings before swinging.',
  }),
  e('kote-men', 'Kote-men combination (solo)', 'technique', {
    description: 'Solo kote followed by men, with continuous footwork.',
    instructions: 'Strike kote with a small, quick cut, move through, and follow with men. Keep the second strike as sharp as the first. One combination is one rep.',
    seconds: 240, reps: 20, difficulty: 2, intensity: 2, equipment: SH,
    safety: 'Keep strikes controlled while you are warming up.',
  }),
  e('empty-suburi', 'Empty-hand suburi (no shinai)', 'technique', {
    description: 'Suburi without a shinai; a travel-friendly alternative to shinai swings.',
    instructions: 'Hold hands in the shinai grip and swing as in joge-buri and zenshin-kotai suburi. Keep the left hand on the centre line and the shoulders relaxed. One swing is one rep.',
    seconds: 180, reps: 40, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Avoid overextending the shoulders; keep the movement smooth.',
  }),
  e('shadow-men-kote', 'Shadow men and kote with footwork (no shinai)', 'technique', {
    description: 'Shadow practice of men and kote strikes using full footwork, no equipment needed.',
    instructions: 'Practise men and kote cuts with empty hands, stepping in and finishing each cut with fumikomi (soft if on a hard floor). One strike is one rep.',
    seconds: 240, reps: 20, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Reduce stamping force on hard or shared floors.',
  }),

  // ---- Conditioning ----
  e('squats', 'Bodyweight squats', 'conditioning', {
    description: 'Builds leg strength for powerful footwork.',
    instructions: 'Feet shoulder-width apart, lower until thighs are about parallel, keep chest up and knees over toes, then stand tall. One squat is one rep.',
    seconds: 150, reps: 15, difficulty: 1, intensity: 2, equipment: BW,
    safety: 'Keep heels on the floor. Reduce depth if the knees are uncomfortable.',
  }),
  e('calf-raises', 'Calf raises', 'conditioning', {
    description: 'Strengthens calves and ankles used in every step.',
    instructions: 'Rise onto the balls of the feet, pause briefly, and lower slowly. Hold a wall or chair for balance if needed.',
    seconds: 120, reps: 20, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Move with control; avoid bouncing at the bottom.',
  }),
  e('lunges', 'Forward lunges', 'conditioning', {
    description: 'Single-leg strength and stability, mirroring the kendo lunge.',
    instructions: 'Step forward into a lunge, front thigh roughly parallel to the floor, then push back to standing. Alternate legs. One lunge is one rep.',
    seconds: 150, reps: 12, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Keep the front knee over the ankle, not past the toes. Reduce range if the knees feel uncomfortable.',
  }),
  e('plank', 'Plank hold', 'conditioning', {
    description: 'Core stability for posture and strong strikes.',
    instructions: 'Hold a straight line from head to heels on forearms and toes. Work in short holds with brief rests.',
    seconds: 120, reps: null, difficulty: 1, intensity: 2, equipment: BW,
    safety: 'Stop if your lower back sags or hurts. Drop to the knees to make it easier.',
  }),
  e('stamina-intervals', 'Footwork stamina intervals', 'conditioning', {
    description: 'High-effort interval work for kendo-specific stamina.',
    instructions: 'Work hard for 20 seconds with fast okuri-ashi or shadow strikes, rest 10 seconds, and repeat. Keep form clean as you tire.',
    seconds: 300, reps: 8, difficulty: 3, intensity: 3, equipment: BW,
    safety: 'Very demanding. Build up gradually, stay hydrated and stop if dizzy or short of breath beyond normal exertion.',
  }),
  e('wrist-curls', 'Dumbbell wrist curls', 'conditioning', {
    description: 'Forearm and wrist strength for grip control.',
    instructions: 'With a light dumbbell, rest the forearm on a thigh and curl the wrist up and down slowly. Work both sides evenly.',
    seconds: 150, reps: 15, difficulty: 1, intensity: 2, equipment: FIT,
    safety: 'Use a light weight and controlled movement. Stop if the wrists or elbows hurt.',
  }),

  // ---- Recovery ----
  e('ankle-mobility', 'Ankle mobility circles', 'recovery', {
    description: 'Gentle ankle mobility for footwork readiness and recovery.',
    instructions: 'Lift one foot slightly and draw slow circles in each direction, then rock gently over the toes and back. Repeat on the other side.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['warmup', 'cooldown'],
    safety: 'Move within a comfortable range only.',
  }),
  e('hip-mobility', 'Hip mobility flow', 'recovery', {
    description: 'Open the hips with gentle leg swings and hip circles.',
    instructions: 'Do hip circles and small controlled leg swings forward, back and sideways, holding a wall for balance if needed.',
    seconds: 150, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['warmup', 'cooldown'],
    safety: 'Keep swings small and controlled; never force the range.',
  }),
  e('shoulder-wrist-mobility', 'Shoulder and wrist mobility', 'recovery', {
    description: 'Prepare the shoulders, wrists and forearms used in suburi.',
    instructions: 'Do slow arm circles, shoulder rolls and wrist circles, then gentle wrist flexor and extensor stretches.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['warmup'],
    safety: 'Stretch gently; stop if you feel pinching or sharp pain.',
  }),
  e('calf-hamstring-stretch', 'Calf and hamstring stretch', 'recovery', {
    description: 'Static stretching to cool down after footwork and conditioning.',
    instructions: 'Hold a calf stretch against a wall, then a gentle seated or standing hamstring stretch. Hold each for 30 to 40 seconds per side and breathe slowly.',
    seconds: 150, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['cooldown'],
    safety: 'Stretch to mild tension only. Do not bounce.',
  }),
  e('easy-walk', 'Easy walk or light movement', 'recovery', {
    description: 'Low-effort movement to promote recovery on easy days.',
    instructions: 'Walk at a relaxed pace or move gently around the room. Keep breathing easy throughout.',
    seconds: 600, reps: null, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Keep the effort easy and stay aware of your surroundings.',
  }),
  e('spine-mobility', 'Spine and posture reset', 'recovery', {
    description: 'Gentle spine mobility and posture work for the upper body.',
    instructions: 'Do slow cat-cow movements, then stand tall and practise a relaxed kamae posture with shoulders down and neck long.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['warmup', 'cooldown'],
    safety: 'Move slowly and within a comfortable range.',
  }),
];
