// Starter exercise library. IDs are stable so the library can be extended later.
// `tags` marks recovery exercises usable as 'warmup' and/or 'cooldown'.
// Structured guidance (purpose, startingPosition, steps, keyPoints, commonMistakes) lives in GUIDE below.
// It is deliberately conservative: kendo technique varies between dojo and teacher, so the app
// reminds users to follow their sensei where it differs.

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
  ...(GUIDE[id] || {}),
  repsOnly: false,
  tags: o.tags || [],
  isCustom: false,
  isActive: true,
});

const g = (purpose, startingPosition, steps, keyPoints, commonMistakes) => ({ purpose, startingPosition, steps, keyPoints, commonMistakes });

const GUIDE = {
  // ---- Footwork ----
  'okuri-ashi': g(
    'Learn the basic kendo way of moving: smooth, balanced steps that keep your posture steady. Nearly every technique starts from it.',
    'Stand in kamae (the guard posture), or with hands held as if gripping a shinai. Right foot slightly forward, left heel slightly raised, weight balanced, knees soft.',
    [
      'Pick a straight line on the floor and set up in kamae at one end.',
      'To go forward, move the right foot first, then bring the left foot up behind it.',
      'To go backward, move the left foot first, then bring the right foot back.',
      'Keep the feet close to the floor and never let them cross or pass each other.',
      'Walk one length forward and back, then pause and check your posture. That is one rep.',
    ],
    ['Head, shoulders and hips stay at a steady height, with no bobbing.', 'The back foot follows the front foot straight away.', 'Move from the hips, not by leaning.'],
    ['Crossing the feet or taking steps that are too long.', 'Bobbing up and down or leaning the upper body forward.', 'Dragging the left foot late or letting the left heel drop.'],
  ),
  'suri-ashi': g(
    'Move with the feet gliding just above the floor so the upper body stays still and quiet.',
    'Same as okuri-ashi (the basic step): kamae, right foot forward, left heel slightly raised, weight balanced.',
    [
      'Start in kamae.',
      'Slide the leading foot a short distance without lifting it, then slide the other foot up behind it.',
      'Practise forward and backward, then left and right. When moving sideways, the foot on the side you are moving toward goes first.',
      'Keep the steps small and even.',
      'Rest briefly between directions.',
    ],
    ['Feet stay low and the movement is quiet.', 'Head stays level.', 'Keep your weight centred over both feet.'],
    ['Lifting the feet or hopping.', 'Large steps that cost you balance.', 'Leaning or bobbing the upper body.'],
  ),
  'fumikomi': g(
    'Learn the stamping step used when striking, so the foot lands together with the cut and the whole body drives forward.',
    'Kamae (guard posture), right foot forward, knees soft, no shinai needed. Use a floor that is safe for stamping.',
    [
      'From kamae, push off the left foot and move the right foot forward in a low, short step.',
      'Land the right foot flat, with the whole sole landing together.',
      'Bring the left foot up close behind straight away, heel slightly raised, ready to move again.',
      'Return to a steady kamae and reset before the next one.',
      'Start gently and add force only as your control improves. Each stamp is one rep.',
    ],
    ['The push comes from the left leg and hips, not from reaching with the front leg.', 'Stay upright; do not lean into the step.', 'The left foot follows quickly.'],
    ['Jumping high or landing on the heel.', 'Reaching with the right foot while the left stays behind.', 'Stamping harder as you get tired.'],
  ),
  'footwork-combo': g(
    'Link the basic steps so moving forward, stamping and retreating flow together.',
    'Kamae (guard posture), right foot forward, with a clear space in front and behind.',
    [
      'Advance two or three steps with okuri-ashi (the basic step).',
      'Finish with one fumikomi step (the stamping step).',
      'Settle into kamae and check your balance.',
      'Retreat the same distance with backward okuri-ashi: left foot first, then the right.',
      'Rest briefly and repeat. One round is one rep.',
    ],
    ['Keep the same posture throughout.', 'End each round standing balanced in kamae.', 'Stay on one straight line.'],
    ['Rushing and losing posture.', 'Drifting off the line.', 'Skipping the pause to check balance.'],
  ),

  // ---- Kendo technique ----
  'joge-buri': g(
    'Practise a large, smooth swing along a straight line so the hands, arms and shoulders learn the movement behind every strike.',
    'Stand in chudan-no-kamae (the middle guard, shinai held in front with the tip aimed toward an imagined opponent\'s throat). Hands relaxed, left hand on the centre line in front of your body.',
    [
      'Raise the shinai straight up and over your head in one smooth movement.',
      'Cut down in a straight line and stop at chudan height, with the tip about at throat height.',
      'Raise it again straight away along the same path, without a pause.',
      'Keep a steady rhythm and breathe naturally.',
      'One up-and-down swing is one rep.',
    ],
    ['Keep the grip light and relaxed. Ask your sensei about your tenouchi (the way the hands grip).', 'Shoulders relaxed, not hunched.', 'The shinai travels on a straight line.'],
    ['Swinging with tense shoulders or stiff arms.', 'Letting the tip dip below chudan or drift sideways.', 'Rushing so the swing loses its straight path.'],
  ),
  'zenshin-kotai': g(
    'Combine the swing with stepping forward and back so the cut and the footwork finish together.',
    'Chudan-no-kamae (the middle guard) with a shinai, with clear space in front and behind.',
    [
      'Raise the shinai overhead as you step forward with the right foot.',
      'Cut down to chudan height, timing the cut to finish with the step as the left foot comes up.',
      'Raise the shinai again and step back, left foot first.',
      'Cut down as the right foot follows.',
      'Repeat in a steady rhythm. One forward-and-back pair is one rep.',
    ],
    ['Hands and feet finish at the same moment.', 'The cut stays on a straight line.', 'Posture stays upright.'],
    ['The hands finishing before or after the feet.', 'Leaning forward on the forward step.', 'Gripping tightly.'],
  ),
  'haya-suburi': g(
    'Build speed, rhythm and stamina by swinging quickly and continuously while keeping the cut clean.',
    'Chudan-no-kamae (the middle guard) with a shinai, with clear space all around you.',
    [
      'Start with a few slow swings to warm up.',
      'Raise the shinai overhead and cut down to chudan height in a small, quick movement.',
      'Alternate a straight cut with diagonal cuts to the left and right (sayu-men). Use the pattern your dojo teaches if you have one.',
      'Speed up gradually, and slow down as soon as the swings get sloppy.',
      'One swing is one rep.',
    ],
    ['Keep the swing compact. Do not raise further than needed.', 'Wrists relaxed and the tip under control.', 'Breathe steadily.'],
    ['Hunching the shoulders or stiffening the wrists.', 'Swinging wildly with no control of the tip.', 'Holding the breath.'],
  ),
  'men-strike': g(
    'Practise cutting men (the top of the head) as one smooth movement of hands and feet.',
    'Chudan-no-kamae (the middle guard) with a shinai, with space to move forward and a safe ceiling height. Imagine an opponent in front of you.',
    [
      'Raise the shinai and step forward with the right foot.',
      'Cut forward and down in a straight line to the imagined men.',
      'Let the right foot land as the cut finishes, and bring the left foot up behind it.',
      'Stay upright and alert (zanshin: staying ready after the strike).',
      'Return to kamae and reset before the next strike. One strike is one rep.',
    ],
    ['Hands, feet and voice finish together. This is called ki-ken-tai-itchi (spirit, sword and body as one).', 'Left hand stays on the centre line.', 'The cut is straight, not pulled to the side.'],
    ['Raising the shinai too high or bending the elbows.', 'Bending forward at the waist.', 'The cut finishing before the foot lands.'],
  ),
  'kote-men': g(
    'Practise a quick, small cut to the wrist (kote) followed by a full cut to the head (men).',
    'Chudan-no-kamae (the middle guard) with a shinai, with space to move forward. Imagine an opponent in front of you.',
    [
      'Raise the shinai a small amount and cut the imagined opponent\'s right wrist (kote) as you step forward.',
      'Bring the shinai back overhead straight away and keep moving forward.',
      'Cut men with a full step, landing with fumikomi (the stamping step).',
      'Stay upright and alert (zanshin), then return to kamae.',
      'One combination is one rep.',
    ],
    ['The kote cut is small and quick.', 'The second cut is as complete as a single men.', 'Keep the footwork continuous, with no stop between cuts.'],
    ['Making the kote cut too big.', 'Stopping after the kote.', 'Posture collapsing on the second cut.'],
  ),
  'empty-suburi': g(
    'Practise the swing without a shinai. It is a useful travel-friendly alternative.',
    'Stand with right foot slightly forward. Hold both hands in front as if gripping a shinai, left hand on the centre line.',
    [
      'Raise both hands overhead along the centre line.',
      'Bring them down to the position they would reach in chudan-no-kamae (the middle guard).',
      'Repeat in a steady rhythm.',
      'Once comfortable, add stepping as in zenshin-kotai suburi.',
      'One swing is one rep.',
    ],
    ['Imagine the shinai: elbows slightly bent, shoulders relaxed.', 'Left hand stays on the centre line.', 'Keep the movement smooth.'],
    ['Locking the elbows or raising the shoulders.', 'Hands drifting off to one side.', 'Swinging too fast and losing form.'],
  ),
  'shadow-men-kote': g(
    'Practise men and kote cuts with full footwork when you have no shinai or limited space.',
    'Stand in kamae with hands held as if gripping a shinai, right foot slightly forward, with space to move forward.',
    [
      'Step forward and cut an imagined men, landing with fumikomi (the stamping step, softer on a hard floor).',
      'Return to kamae.',
      'Step forward and cut an imagined kote (the opponent\'s wrist) with a smaller, quicker movement.',
      'Stay upright and alert (zanshin) after each cut.',
      'Alternate the two. One strike is one rep.',
    ],
    ['Hands and feet finish together.', 'Left hand stays on the centre line.', 'Keep the stamp soft where the floor is hard.'],
    ['Stamping hard on a hard floor.', 'Bending forward at the waist.', 'Skipping the reset between strikes.'],
  ),

  // ---- Conditioning ----
  'squats': g(
    'Strengthen the thighs and hips for stable, powerful footwork.',
    'Stand with feet about shoulder-width apart, toes pointing slightly outward, arms held in front for balance.',
    [
      'Keep your chest up and tighten your stomach lightly.',
      'Bend at the hips and knees, as if sitting back onto a chair.',
      'Lower until the thighs are about parallel to the floor, or as far as is comfortable.',
      'Push through the whole foot to stand tall.',
      'Move at a controlled pace. One squat is one rep.',
    ],
    ['Knees track in line with the toes.', 'Heels stay on the floor.', 'Back stays straight, chest up.'],
    ['Knees collapsing inward.', 'Heels lifting.', 'Rounding the back or dropping down too fast.'],
  ),
  'calf-raises': g(
    'Strengthen the calves and ankles used in every step.',
    'Stand tall, feet about hip-width apart, with fingertips on a wall or chair for balance.',
    [
      'Rise slowly onto the balls of both feet.',
      'Pause briefly at the top.',
      'Lower slowly until the heels touch the floor.',
      'Repeat at a steady pace.',
    ],
    ['Rise straight up without letting the ankles roll outward.', 'Lower more slowly than you rise.'],
    ['Bouncing at the bottom.', 'Rolling the ankles outward.', 'Leaning heavily on the support.'],
  ),
  'lunges': g(
    'Build single-leg strength and stability for powerful forward movement.',
    'Stand tall with feet about hip-width apart, hands on hips or held in front.',
    [
      'Step forward about one comfortable stride.',
      'Lower the back knee toward the floor until the front thigh is roughly parallel to the floor.',
      'Keep the front knee above the ankle and the torso upright.',
      'Push through the front foot to return to standing.',
      'Alternate legs. One lunge is one rep.',
    ],
    ['Upright torso, looking ahead.', 'Front knee stays in line with the toes.', 'Control the movement.'],
    ['Front knee drifting past the toes or inward.', 'Leaning forward.', 'Using momentum instead of control.'],
  ),
  'plank': g(
    'Build core strength for steady posture and strong strikes.',
    'Forearms on the floor with elbows under the shoulders, legs extended behind, toes on the floor. Drop to the knees to make it easier.',
    [
      'Lift the hips so the body forms a straight line from head to heels.',
      'Tighten the stomach and buttocks lightly and look at the floor.',
      'Breathe steadily.',
      'Hold only while your form stays good, then rest.',
      'Repeat short holds with brief rests until the time is up.',
    ],
    ['Keep a straight line from head to heels.', 'Keep breathing.', 'A shorter good hold is better than a long sagging one.'],
    ['Hips sagging or rising too high.', 'Holding the breath.', 'Carrying on after the form breaks.'],
  ),
  'stamina-intervals': g(
    'Build kendo-specific stamina with short, hard efforts followed by short rests.',
    'Clear floor area. Stand in kamae (the guard posture) with hands held as if gripping a shinai.',
    [
      'Work hard for 20 seconds with fast okuri-ashi (the basic step) or shadow strikes.',
      'Rest for 10 seconds. Breathe and shake out your arms and legs.',
      'Repeat. One work-and-rest round is one rep.',
      'Keep your form the same in the last rounds. Shorten the effort if it falls apart.',
    ],
    ['Hard but controlled effort.', 'Stop if you feel dizzy or unwell.', 'Keep the rests.'],
    ['Starting too fast and fading.', 'Sloppy form when tired.', 'Skipping the rests.'],
  ),
  'wrist-curls': g(
    'Build forearm and wrist strength for a controlled grip.',
    'Sit with one forearm resting on your thigh, palm up, wrist past the knee, holding a light dumbbell.',
    [
      'Let the weight lower slowly by bending the wrist down.',
      'Curl the wrist up as far as is comfortable.',
      'Lower slowly again.',
      'Finish your reps, then repeat on the other arm with the same number.',
    ],
    ['Only the wrist moves; the forearm stays supported.', 'Slow and controlled.', 'Work both sides evenly.'],
    ['Using a weight that is too heavy.', 'Lifting the forearm off the thigh.', 'Jerking the weight up.'],
  ),

  // ---- Recovery ----
  'ankle-mobility': g(
    'Gently loosen the ankles for footwork readiness and recovery.',
    'Stand holding a wall or chair, or sit with one leg extended.',
    [
      'Lift one foot slightly off the floor.',
      'Draw slow circles with the toes in one direction, then the other.',
      'Rock gently over the toes and back.',
      'Swap to the other foot.',
    ],
    ['Slow and smooth.', 'Stay within a comfortable range.'],
    ['Forcing the range.', 'Moving the whole leg instead of the ankle.', 'Rushing.'],
  ),
  'hip-mobility': g(
    'Open the hips with gentle circles and swings.',
    'Stand tall next to a wall or chair, with one hand resting on it for balance.',
    [
      'Make slow hip circles in one direction, then the other.',
      'Swing one leg gently forward and back.',
      'Swing the same leg gently from side to side.',
      'Swap legs and repeat.',
    ],
    ['Keep the swings small and controlled.', 'Stay tall through the upper body.'],
    ['Big, forceful swings.', 'Leaning to make the swing bigger.', 'Holding the breath.'],
  ),
  'shoulder-wrist-mobility': g(
    'Prepare the shoulders, wrists and forearms used in suburi (practice swings).',
    'Stand tall with feet hip-width apart and arms relaxed at your sides.',
    [
      'Make slow arm circles, starting small and getting a little bigger.',
      'Roll the shoulders backward, then forward.',
      'Circle the wrists in both directions.',
      'Gently stretch the wrist: hold one arm out, palm up, and use the other hand to ease the fingers back a little. Then repeat with the palm down.',
    ],
    ['Gentle stretching only.', 'Keep the neck and shoulders relaxed.'],
    ['Stretching to the point of pain.', 'Shrugging the shoulders up.', 'Rushing through the circles.'],
  ),
  'calf-hamstring-stretch': g(
    'Stretch the calves and hamstrings to cool down after footwork and conditioning.',
    'Stand facing a wall with hands on it for the calf stretch. A seated position on the floor or a chair works for the hamstring stretch.',
    [
      'Calf: step one foot back with the heel down, bend the front knee and lean toward the wall until you feel a mild stretch. Hold 30 to 40 seconds, then swap.',
      'Hamstring: extend one leg with the heel on the floor and hinge forward from the hips until you feel a mild stretch. Hold 30 to 40 seconds, then swap.',
      'Breathe slowly throughout.',
    ],
    ['Mild tension only.', 'Hinge from the hips and keep the back long.'],
    ['Bouncing in the stretch.', 'Rounding the back.', 'Pushing into sharp pain.'],
  ),
  'easy-walk': g(
    'Keep moving at a very easy effort to support recovery on lighter days.',
    'Stand tall in comfortable shoes with shoulders relaxed.',
    [
      'Walk at a relaxed pace.',
      'Keep your breathing easy. You should be able to talk comfortably.',
      'Let your arms swing naturally.',
    ],
    ['Easy effort throughout.', 'Stay aware of your surroundings.'],
    ['Pushing the pace.', 'Hunching the shoulders or looking down.'],
  ),
  'spine-mobility': g(
    'Gently move the spine and reset your posture.',
    'Start on hands and knees, hands under the shoulders and knees under the hips.',
    [
      'Cat-cow: slowly round the back and let the head drop, then gently arch the back and lift the head. Repeat slowly.',
      'Stand up with feet about hip-width apart.',
      'Practise a relaxed kamae (the guard posture): shoulders down, neck long, weight balanced and knees soft.',
    ],
    ['Move slowly and breathe.', 'Stay within a comfortable range.'],
    ['Forcing the arch or the round.', 'Holding the breath.', 'Lifting the shoulders toward the ears.'],
  ),
};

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
