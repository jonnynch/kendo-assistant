// Starter exercise library. IDs are stable so the library can be extended later.
// `tags` marks recovery exercises usable as 'warmup' and/or 'cooldown'. Those never progress.
// `cues` (optional) are short hints shown from level 1 upward (see core/progression.js).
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
  progressionKind: o.progress ?? null, // null: chosen automatically, see core/progression.js
  progressionCues: o.cues || [],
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

  // ---- Added in the library expansion ----
  // Footwork
  'ashi-sabaki': g(
    'Practise moving in every direction while keeping the same posture and facing the front, so you can adjust distance and angle without turning your body.',
    'Kamae (the guard posture), or hands held as if gripping a shinai, right foot slightly forward. Mark a square about two steps wide on the floor, or imagine one.',
    [
      'Move forward two steps with okuri-ashi (the basic step).',
      'Move sideways to the right two steps. The right foot moves first, then the left foot follows.',
      'Move backward two steps: left foot first, then the right.',
      'Move sideways to the left two steps. The left foot moves first, then the right foot follows.',
      'You are back at the start. That is one lap and one rep. Do the next lap in the opposite order.',
    ],
    ['Always face the front. Never turn the shoulders or hips toward the direction of travel.', 'The foot on the side you are moving toward goes first.', 'Keep your head level and the steps even.'],
    ['Crossing the feet or turning the body sideways.', 'Steps that grow longer when you speed up.', 'Letting the left heel drop.'],
  ),
  'hiraki-ashi': g(
    'Learn the opening step: moving diagonally to the side to take your body off the line of an attack, then returning ready to strike.',
    'Kamae (the guard posture), or hands held as if gripping a shinai, right foot slightly forward. Clear space on both sides.',
    [
      'Step diagonally forward to the right. The right foot moves first, then bring the left foot up behind it.',
      'Settle into kamae and check that your body still faces the front.',
      'Step diagonally forward to the left. The left foot moves first, then bring the right foot up to it.',
      'Settle into kamae again and reset your distance.',
      'Right and left together make one rep.',
    ],
    ['Move off the line with small, quick steps.', 'Keep the body facing the front and the head level.', 'Finish each step balanced and ready to move again.'],
    ['Stepping too far and losing balance.', 'Turning the shoulders along with the feet.', 'Standing up tall or bobbing during the step.'],
  ),
  'tsugi-ashi': g(
    'Practise the following step used to cover a long distance quickly and still arrive balanced.',
    'Kamae (the guard posture), right foot forward, with at least three steps of clear space ahead. Soft floor contact is fine; no shinai needed.',
    [
      'From kamae, bring the left foot up close behind the right foot.',
      'Step forward with the right foot at once, so the two movements run together.',
      'Finish in kamae, balanced, with the left foot brought up behind the right.',
      'Walk back with okuri-ashi, or reset, and repeat.',
      'Start slowly and speed up only while the posture stays steady. One advance is one rep.',
    ],
    ['The two foot movements follow each other smoothly, without a stop between them.', 'Stay upright and keep the head level.', 'Land flat and quietly.'],
    ['Lunging forward and leaning the upper body.', 'Stopping between the two foot movements.', 'Landing hard on the heel.'],
  ),
  'soft-fumikomi': g(
    'Practise the timing of the stamping step quietly and with little impact, so you can train it at home at any hour.',
    'Kamae (the guard posture), right foot slightly forward, knees soft, in socks or on a mat. No shinai needed.',
    [
      'Raise the right foot slightly off the floor.',
      'Let it come down flat with a soft landing, and bring the left foot up so the left heel stays raised.',
      'Push gently from the left leg and hips as you land, as if driving forward.',
      'Keep the upper body upright and the head still.',
      'Repeat at a steady rhythm. Each landing is one rep.',
    ],
    ['Land with the whole sole at the same time.', 'The drive comes from the left leg and hips.', 'Keep it quiet: if it is loud, it is too hard.'],
    ['Landing on the heel.', 'Lifting the foot too high.', 'Leaning the body forward.'],
  ),

  // Kendo technique
  'shadow-kirikaeshi': g(
    'Practise kirikaeshi (continuous large cuts to the left and right) as a solo drill for rhythm, breathing and clean footwork.',
    'Chudan-no-kamae (the middle guard) with a shinai, with clear space in front and behind, and safe ceiling height. Imagine an opponent in front of you.',
    [
      'Step forward and cut one straight men.',
      'Advance, cutting sayu-men (diagonal cuts to the left and right temples) alternately, with each cut matched to a step. A common pattern is four cuts forward.',
      'Retreat the same way, cutting sayu-men alternately with each backward step. A common pattern is five cuts backward.',
      'Finish with one full men and return to kamae with zanshin (staying alert).',
      'One complete round is one rep. Rest briefly between rounds.',
    ],
    ['Keep every cut large and the same size from the first to the last.', 'Breathe out steadily through each round. Do not hold your breath.', 'Hands and feet move together on each cut.'],
    ['Cuts that get smaller and faster as you tire.', 'Cuts that end at a different height on each side.', 'Holding the breath, or leaning forward.'],
  ),
  'empty-kirikaeshi': g(
    'Practise the kirikaeshi pattern without a shinai: a travel-friendly way to keep the rhythm and footwork.',
    'Stand in kamae with hands held as if gripping a shinai, right foot slightly forward, with space to move forward and back.',
    [
      'Step forward and make one straight men cut with empty hands.',
      'Advance, cutting sayu-men (diagonal cuts to the left and right) alternately with each step. A common pattern is four cuts forward.',
      'Retreat the same way with alternating cuts. A common pattern is five cuts backward.',
      'Finish with one full men and return to kamae with zanshin (staying alert).',
      'One round is one rep. Rest briefly between rounds.',
    ],
    ['Hands move along the centre line and finish at the same height each time.', 'Keep the steps smooth, with no stamping needed.', 'Breathe out steadily.'],
    ['Letting the elbows lock or the shoulders rise.', 'Hands drifting off the centre line.', 'Rushing the retreat and losing posture.'],
  ),
  'sayu-men-suburi': g(
    'Learn to cut diagonally to the left and right temples with control and an even size on both sides.',
    'Chudan-no-kamae (the middle guard) with a shinai, with clear space around you and a safe ceiling height.',
    [
      'Raise the shinai overhead along the centre line.',
      'Cut diagonally down to the left, stopping the shinai at about shoulder height.',
      'Raise it straight overhead again.',
      'Cut diagonally down to the right and stop at about shoulder height.',
      'One cut on each side is one rep. Keep a slow, even rhythm.',
    ],
    ['The shinai always passes through the centre line overhead.', 'Both sides finish at the same height.', 'Keep the grip light and the shoulders relaxed.'],
    ['Swinging the shinai out to the side instead of raising it overhead.', 'Stopping lower on one side.', 'Gripping tightly.'],
  ),
  'kote-suburi': g(
    'Practise the small, quick cut used for kote, so the cut stays compact and accurate.',
    'Chudan-no-kamae (the middle guard) with a shinai, with clear space around you.',
    [
      'Raise the shinai a small amount, just enough to clear the line of the imagined opponent\'s hands.',
      'Cut forward and down, stopping at about the height of the imagined opponent\'s wrist.',
      'Return to chudan with a small, controlled movement.',
      'Repeat at an even rhythm. When comfortable, add one step forward and back with each cut.',
      'One cut is one rep.',
    ],
    ['Keep the cut small and quick; the tip stays under control.', 'The left hand stays on the centre line.', 'Shoulders and wrists stay relaxed.'],
    ['Raising the shinai as high as for men.', 'Pushing the shinai out with the right arm only.', 'The tip dropping well below the target height.'],
  ),
  'haya-suburi-footwork': g(
    'Combine fast swings with continuous stepping for kendo-specific speed, rhythm and stamina.',
    'Chudan-no-kamae (the middle guard) with a shinai, with space to move forward and back in a straight line.',
    [
      'Start with a few slow, steady swings to warm up.',
      'Step forward as you swing, matching one swing to one step. Continue for a short distance.',
      'Step backward in the same way, one swing to each step.',
      'Keep the swings compact and the rhythm even. Slow down as soon as the form slips.',
      'Count each swing as one rep and rest briefly between sets.',
    ],
    ['Hands and feet finish each swing together.', 'The tip stays under control and the left hand on the centre line.', 'Breathe steadily; do not hold your breath.'],
    ['Swinging wildly or too high as you speed up.', 'Feet and hands out of step.', 'Leaning the upper body forward.'],
  ),
  'empty-haya-suburi': g(
    'Practise fast, continuous swings without a shinai: a quiet, travel-friendly way to build rhythm and stamina.',
    'Stand in kamae with hands held as if gripping a shinai, right foot slightly forward, with clear space around you.',
    [
      'Start with a few slow swings.',
      'Raise both hands overhead and bring them down to the chudan position in a small, quick movement.',
      'Alternate straight cuts and diagonal cuts to the left and right, or use the pattern your dojo teaches.',
      'Speed up gradually and slow down when the form slips.',
      'One swing is one rep.',
    ],
    ['Keep the movement compact and the hands on the centre line.', 'Shoulders and wrists stay relaxed.', 'Breathe steadily.'],
    ['Hunching the shoulders.', 'Hands drifting to one side.', 'Swinging so fast that the form is lost.'],
  ),
  'kamae-hold': g(
    'Build a steady, relaxed posture by holding kamae (the guard posture) and checking it piece by piece.',
    'Stand in chudan-no-kamae with hands held as if gripping a shinai, or with a shinai. A mirror helps if you have one.',
    [
      'Set your feet: right foot slightly forward, left heel slightly raised, weight evenly balanced.',
      'Check your posture from the feet up: soft knees, level hips, long back, relaxed shoulders, head up.',
      'Check your hands: left hand in front of the navel on the centre line, grip light.',
      'Hold the position and breathe slowly, staying alert and relaxed.',
      'Rest briefly and repeat, resetting the posture each time.',
    ],
    ['Relaxed but ready: no tension in the shoulders or neck.', 'Your weight stays even; do not lean back onto the heels.', 'Breathe out slowly and steadily.'],
    ['Pushing the chest out or arching the lower back.', 'Raising the shoulders.', 'Standing with the weight on the back foot.'],
  ),

  // Conditioning
  'glute-bridge': g(
    'Strengthen the buttocks and hips, which drive every step and cut.',
    'Lie on your back with knees bent, feet flat on the floor about hip-width apart, arms resting by your sides.',
    [
      'Press through your feet and lift your hips until your body forms a straight line from the shoulders to the knees.',
      'Squeeze your buttocks lightly at the top and hold for a moment.',
      'Lower slowly until your hips almost touch the floor.',
      'Repeat at a controlled pace. One lift is one rep.',
    ],
    ['Push through the whole foot.', 'Lift with the buttocks, not by arching the lower back.', 'Lower more slowly than you lift.'],
    ['Over-arching the lower back at the top.', 'Letting the knees fall inward.', 'Rushing and using momentum.'],
  ),
  'wall-sit': g(
    'Build thigh endurance for holding a low, stable posture.',
    'Stand with your back against a wall, feet about shoulder-width apart and a step or two away from the wall.',
    [
      'Slide down the wall until your thighs are about parallel to the floor, or as low as is comfortable.',
      'Keep your knees above your ankles and your back flat against the wall.',
      'Hold, breathing steadily.',
      'Slide back up when you tire or the time is up. Rest and repeat.',
    ],
    ['Knees stay in line with the toes.', 'Weight is on the whole foot, not just the toes.', 'Keep breathing; do not hold your breath.'],
    ['Sitting lower than is comfortable for the knees.', 'Resting the hands on the thighs.', 'Holding the breath.'],
  ),
  'step-ups': g(
    'Build single-leg strength and balance for powerful forward movement.',
    'Stand facing a sturdy step, low bench or bottom stair that will not slip. Use a wall or rail for balance if needed.',
    [
      'Place your whole right foot on the step.',
      'Press through the right heel and stand up fully onto the step.',
      'Lower the left foot back down slowly, then the right.',
      'Do half of your reps leading with the right leg, then change to the left leg.',
      'One step up and down is one rep.',
    ],
    ['Push through the heel of the leg on the step.', 'Stand up tall at the top.', 'Lower slowly and with control.'],
    ['Pushing off the back foot instead of the front leg.', 'Letting the knee fall inward.', 'Using a wobbly or high step.'],
  ),
  'skipping-rope': g(
    'Build footwork rhythm, light feet and endurance.',
    'Stand tall holding a rope, with elbows close to your sides and the rope behind your heels. Use a clear area with a suitable floor.',
    [
      'Swing the rope over your head using your wrists, not your whole arms.',
      'Jump just high enough to clear the rope, landing softly on the balls of your feet.',
      'Keep a steady rhythm and stay relaxed through the shoulders.',
      'Take a brief rest whenever you trip or tire, then carry on until the time is up.',
    ],
    ['Small, quiet jumps.', 'Turn the rope with the wrists.', 'Soft knees on every landing.'],
    ['Jumping too high.', 'Turning the rope with big arm circles.', 'Landing flat-footed on the heels.'],
  ),
  'side-plank': g(
    'Strengthen the sides of the trunk, which keep your posture steady during movement.',
    'Lie on your side with your forearm on the floor under the shoulder and your legs stacked. Bend the knees to make it easier.',
    [
      'Lift the hips so that the body forms a straight line from the head to the feet (or knees).',
      'Keep the shoulder directly above the elbow.',
      'Breathe steadily and hold while the form stays good.',
      'Lower and rest, then repeat on the other side for the same time.',
    ],
    ['Keep a straight line from head to feet.', 'Hips stay lifted and facing forward.', 'Work both sides equally.'],
    ['Hips sagging toward the floor.', 'Rolling the body forward or back.', 'Holding the breath.'],
  ),
  'dead-bug': g(
    'Build core control so the trunk stays steady while the arms and legs move.',
    'Lie on your back with arms pointing up toward the ceiling and hips and knees bent at 90 degrees, shins parallel to the floor.',
    [
      'Press your lower back lightly into the floor and tighten your stomach.',
      'Slowly lower your right arm overhead and your left leg toward the floor, without letting your back arch.',
      'Return to the start.',
      'Repeat with the left arm and right leg.',
      'One movement on each side is one rep.',
    ],
    ['The lower back stays in contact with the floor.', 'Move slowly and breathe out as you extend.', 'Only go as far as you can control.'],
    ['Letting the back arch off the floor.', 'Moving quickly.', 'Holding the breath.'],
  ),
  'mountain-climbers': g(
    'Build fast legs and endurance with a high-effort drill that also works the core.',
    'High plank position: hands on the floor under the shoulders, body in a straight line from head to heels.',
    [
      'Keep the body straight and the stomach tight.',
      'Drive one knee toward the chest.',
      'Switch legs quickly, as if running on the spot in the plank position.',
      'Keep a steady rhythm and stay in control. Slow down before the form is lost.',
      'Each leg drive is one rep.',
    ],
    ['Hips stay level and low.', 'Hands stay under the shoulders.', 'Keep a steady breathing rhythm.'],
    ['Bouncing the hips up.', 'Letting the shoulders drift behind the hands.', 'Rushing until the form breaks.'],
  ),
  'single-leg-balance': g(
    'Build the balance and ankle control that support stable footwork.',
    'Stand tall next to a wall or sturdy chair, one hand lightly on it if needed, feet hip-width apart.',
    [
      'Shift your weight onto the right foot and lift the left foot a few centimetres off the floor.',
      'Keep your hips level, your knee soft and your eyes on a fixed point ahead.',
      'Hold, breathing normally.',
      'Change legs and hold for the same time.',
    ],
    ['Hips stay level.', 'Look at a fixed point to help your balance.', 'Do the same on both sides.'],
    ['Locking the standing knee.', 'Leaning to one side.', 'Gripping the support tightly.'],
  ),
  'skater-hops': g(
    'Build side-to-side power and landing control for quick direction changes.',
    'Stand on one leg with a soft knee, on a clear, non-slip surface with room to hop a metre or so sideways.',
    [
      'Push off the standing leg and hop sideways to land on the other foot.',
      'Land softly with a bent knee and hold the landing for a moment.',
      'Push off again, back to the first side.',
      'Keep your chest up and your landings quiet.',
      'One hop is one rep.',
    ],
    ['A quiet, balanced landing is more important than distance.', 'Knee tracks over the toes on each landing.', 'Keep the upper body upright.'],
    ['Landing stiff-legged.', 'Letting the knee collapse inward.', 'Hopping further than you can control.'],
  ),
  'quick-feet': g(
    'Train fast, light foot speed that carries over to footwork and strikes.',
    'Stand with feet hip-width apart, knees slightly bent, weight on the balls of the feet, on a non-slip surface.',
    [
      'Tap your feet quickly on the spot, staying light and small.',
      'Keep your upper body relaxed and upright.',
      'Work for a short burst, then slow down and rest briefly.',
      'Repeat until the time is up, keeping the same quality in the last bursts.',
    ],
    ['Small, quick, quiet steps.', 'Stay on the balls of the feet.', 'Relaxed shoulders and an easy breath.'],
    ['Stamping heavily.', 'Leaning back or looking down.', 'Holding the breath.'],
  ),
  'push-ups': g(
    'Strengthen the chest, shoulders, arms and trunk for steady swings.',
    'High plank position with hands slightly wider than the shoulders. Rest the knees on the floor to make it easier.',
    [
      'Keep the body in a straight line from head to heels (or knees).',
      'Lower the chest toward the floor, with elbows at about 45 degrees to the body.',
      'Press back up to the starting position.',
      'Move at a controlled pace. One push-up is one rep.',
    ],
    ['Keep a straight line from head to heels.', 'Lower with control.', 'Elbows point back, not straight out to the sides.'],
    ['Hips sagging or piking up.', 'Flaring the elbows wide.', 'Dropping down without control.'],
  ),
  'tenouchi-towel': g(
    'Build forearm and grip strength with the wringing action that resembles the kendo hand grip (tenouchi).',
    'Stand or sit tall holding a rolled towel with both hands, as if gripping a shinai, with the left hand at one end.',
    [
      'Hold the towel in front of you at about chudan height.',
      'Gently wring the towel, turning the hands in opposite directions as if squeezing it.',
      'Release and turn the hands back the other way, as if wringing in reverse.',
      'Keep the shoulders and arms relaxed so that only the hands and forearms are working.',
      'One squeeze and release is one rep.',
    ],
    ['Squeeze with the little fingers and ring fingers, and keep the index and thumb relaxed.', 'Smooth, steady movements.', 'Keep the shoulders relaxed.'],
    ['Using the shoulders and arms instead of the hands.', 'Gripping too hard throughout.', 'Rushing the reps.'],
  ),

  // Recovery and mobility
  'hip-flexor-stretch': g(
    'Release the front of the hips, which work hard in lunging and stepping.',
    'Kneel on one knee on a mat or a folded towel, with the other foot flat on the floor in front.',
    [
      'Keep your torso tall and tighten your stomach lightly.',
      'Gently tuck your hips under and shift your weight forward until you feel a mild stretch at the front of the back hip.',
      'Hold for 30 seconds, breathing slowly.',
      'Change legs and repeat.',
    ],
    ['Mild stretch only.', 'Keep the front knee above the ankle.', 'Stay tall, not arched.'],
    ['Arching the lower back.', 'Letting the front knee drift past the toes.', 'Bouncing in the stretch.'],
  ),
  'quad-stretch': g(
    'Stretch the thighs after footwork and leg conditioning.',
    'Stand tall next to a wall or chair, one hand resting on it for balance.',
    [
      'Bend one knee and take hold of the ankle behind you.',
      'Keep your knees close together and the hips level.',
      'Gently draw your heel toward your buttock until you feel a mild stretch at the front of the thigh.',
      'Hold for 30 seconds, then change legs.',
    ],
    ['Mild tension only.', 'Stand tall and keep the hips level.', 'Breathe slowly.'],
    ['Pulling hard on the foot.', 'Arching the lower back.', 'Letting the knee swing out to the side.'],
  ),
  'thoracic-rotation': g(
    'Loosen the upper back so the shoulders and trunk can move freely in swings.',
    'Kneel on hands and knees, hands under the shoulders and knees under the hips.',
    [
      'Place your right hand lightly behind your head.',
      'Slowly rotate your upper body to the right, pointing the right elbow up toward the ceiling.',
      'Return and bring the elbow back toward the left arm.',
      'Repeat several times, then change sides.',
    ],
    ['Move slowly and follow the elbow with your eyes.', 'Rotation comes from the upper back, not the lower back.', 'Breathe out as you rotate.'],
    ['Forcing the movement or swinging.', 'Letting the hips shift sideways.', 'Holding the breath.'],
  ),
  'warmup-march': g(
    'Raise your heart rate and body temperature gently before kendo practice.',
    'Stand tall with feet hip-width apart and arms relaxed.',
    [
      'March on the spot at an easy pace, lifting the knees to a comfortable height.',
      'Swing the arms naturally, then add some larger arm circles.',
      'After a minute, add a few small side-steps and heel flicks.',
      'Keep the effort light enough to talk comfortably.',
    ],
    ['Easy effort that builds gradually.', 'Stay tall and relaxed.', 'Land softly.'],
    ['Starting too fast.', 'Hunching the shoulders.', 'Stamping on the floor.'],
  ),
  'deep-squat-mobility': g(
    'Loosen the ankles, knees and hips with a supported deep squat.',
    'Stand with feet slightly wider than the shoulders, toes turned out a little. Hold a door frame or a sturdy support if you need to.',
    [
      'Sit slowly down into a squat as far as is comfortable, keeping your heels on the floor.',
      'Keep your chest lifted and press your knees gently out over your toes.',
      'Hold briefly, breathing slowly.',
      'Stand up slowly, and repeat.',
    ],
    ['Move within a pain-free range only.', 'Knees follow the line of the toes.', 'Hold support if your balance needs it.'],
    ['Letting the heels lift.', 'Letting the knees collapse inward.', 'Forcing the depth.'],
  ),
  'child-pose-breathing': g(
    'Slow down and release the back and hips with calm breathing at the end of a session.',
    'Kneel on a mat with your big toes together and your knees apart, sitting back toward your heels.',
    [
      'Fold forward and rest your arms in front of you with your forehead on the floor or a cushion.',
      'Breathe in slowly through the nose and feel the back of the ribs widen.',
      'Breathe out slowly and let your hips sink back toward your heels.',
      'Stay for several slow breaths, then rise slowly.',
    ],
    ['Slow, easy breathing.', 'Let your body relax with each breath out.', 'Use a cushion under the knees or hips if it is more comfortable.'],
    ['Forcing the hips down.', 'Holding the breath.', 'Rushing to get up.'],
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

  e('ashi-sabaki', 'Ashi-sabaki patterns (direction changes)', 'footwork', {
    description: 'Footwork in a square pattern: forward, sideways, backward, sideways, always facing the front.',
    instructions: 'Move in a square with okuri-ashi: forward two steps, right two, back two, left two, keeping the body facing front. One lap is one rep; reverse the order on the next lap.',
    seconds: 240, reps: 8, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Clear the floor of obstacles and keep steps small. Stop if you feel knee or ankle pain.',
  }),
  e('hiraki-ashi', 'Hiraki-ashi (opening step)', 'footwork', {
    description: 'Diagonal opening steps to the left and right that take the body off the line.',
    instructions: 'From kamae, step diagonally forward to the right (right foot first), reset, then diagonally forward to the left (left foot first). Keep the body facing front. One right-and-left pair is one rep.',
    seconds: 180, reps: 12, difficulty: 2, intensity: 1, equipment: BW,
    safety: 'Keep steps small and balanced, with clear space on both sides.',
  }),
  e('tsugi-ashi', 'Tsugi-ashi (following step)', 'footwork', {
    description: 'The following step for covering a long distance while staying balanced.',
    instructions: 'From kamae, bring the left foot up behind the right, step forward with the right foot, and finish balanced in kamae. Walk back and repeat. One advance is one rep.',
    seconds: 180, reps: 12, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Land flat-footed and soften the landing on hard floors.',
  }),
  e('soft-fumikomi', 'Soft fumikomi in place (quiet)', 'footwork', {
    description: 'A quiet, low-impact way to practise the timing of the stamping step at home.',
    instructions: 'In kamae, lift the right foot slightly and land flat and softly while the left foot comes up with the heel raised. Keep it quiet and steady. One landing is one rep.',
    seconds: 120, reps: 20, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Use socks or a mat on a non-slip floor. Stop if your heels or shins hurt.',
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
    cues: ['Keep every swing the same size even when you are tired.', 'Add a few swings with a step forward and back.'],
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

  e('shadow-kirikaeshi', 'Shadow kirikaeshi (shinai)', 'technique', {
    description: 'Solo kirikaeshi pattern: large men and sayu-men cuts with matching footwork, forward and back.',
    instructions: 'Cut men, advance with alternating sayu-men cuts, retreat with alternating sayu-men cuts, finish with men and zanshin. A common pattern is four forward and five back; follow your dojo\'s version. One round is one rep.',
    seconds: 240, reps: 6, difficulty: 2, intensity: 2, equipment: SH,
    safety: 'Check ceiling height and surroundings. Stop if you feel dizzy, and rest if your shoulders or wrists hurt.',
    cues: ['Keep every cut the same size from the first to the last.', 'Finish each round with a full men and a clear zanshin.'],
  }),
  e('empty-kirikaeshi', 'Shadow kirikaeshi (no shinai)', 'technique', {
    description: 'The kirikaeshi pattern with empty hands: a travel-friendly rhythm and footwork drill.',
    instructions: 'With empty hands in the shinai grip, cut men, advance with alternating sayu-men, retreat with alternating sayu-men, finish with men and zanshin. Follow your dojo\'s pattern. One round is one rep.',
    seconds: 240, reps: 6, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Keep movements smooth and clear the space around you.',
    cues: ['Keep every cut the same size from the first to the last.', 'Finish each round with a full men and a clear zanshin.'],
  }),
  e('sayu-men-suburi', 'Sayu-men suburi (slow, controlled)', 'technique', {
    description: 'Slow diagonal cuts to the left and right with an even size on both sides.',
    instructions: 'Raise the shinai overhead, cut diagonally to the left and stop at about shoulder height, raise again, then cut to the right. One cut on each side is one rep.',
    seconds: 180, reps: 40, difficulty: 1, intensity: 1, equipment: SH,
    safety: 'Check the space around you. Keep the grip light and stop if wrists or elbows hurt.',
  }),
  e('kote-suburi', 'Kote suburi (small cut)', 'technique', {
    description: 'Compact, quick cuts at kote height to keep the cut small and accurate.',
    instructions: 'Raise the shinai a small amount, cut forward and down to about wrist height, and return to chudan. Add a small step forward and back once comfortable. One cut is one rep.',
    seconds: 180, reps: 40, difficulty: 1, intensity: 1, equipment: SH,
    safety: 'Keep the cuts controlled and relaxed. Stop if wrists or forearms hurt.',
  }),
  e('haya-suburi-footwork', 'Haya-suburi with footwork', 'technique', {
    description: 'Fast continuous swings matched to forward and backward steps for speed, rhythm and stamina.',
    instructions: 'Match one swing to one step, forward then backward along a line, keeping the swings compact and the rhythm even. Slow down when form slips. One swing is one rep.',
    seconds: 180, reps: 60, difficulty: 3, intensity: 3, equipment: SH,
    safety: 'Very demanding on the shoulders, forearms and legs. Clear the space behind you and stop when form degrades.',
  }),
  e('empty-haya-suburi', 'Empty-hand haya-suburi (no shinai)', 'technique', {
    description: 'Fast continuous swings without a shinai: a quiet, travel-friendly speed and stamina drill.',
    instructions: 'In the shinai grip, make small, quick overhead swings, alternating straight and diagonal cuts. Speed up gradually and slow down when form slips. One swing is one rep.',
    seconds: 180, reps: 60, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Keep the movement compact and relaxed. Stop if shoulders or elbows hurt.',
  }),
  e('kamae-hold', 'Kamae and zanshin posture hold', 'technique', {
    description: 'Hold chudan-no-kamae and check posture, hands and breathing piece by piece.',
    instructions: 'Stand in chudan-no-kamae, check feet, knees, hips, shoulders and hands, hold with slow breathing, rest and reset. Works with or without a shinai.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Keep the knees soft and stay relaxed. Stop if you feel dizzy.',
  }),

  // ---- Conditioning ----
  e('squats', 'Bodyweight squats', 'conditioning', {
    description: 'Builds leg strength for powerful footwork.',
    instructions: 'Feet shoulder-width apart, lower until thighs are about parallel, keep chest up and knees over toes, then stand tall. One squat is one rep.',
    seconds: 150, reps: 15, difficulty: 1, intensity: 2, equipment: BW,
    safety: 'Keep heels on the floor. Reduce depth if the knees are uncomfortable.',
    cues: ['Take about three seconds to lower on each squat.', 'Pause for two seconds at the bottom.'],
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
    cues: ['Briefly lift one foot a few centimetres, alternating feet.', 'Move to a longer hold with fewer rests.'],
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

  e('glute-bridge', 'Glute bridge', 'conditioning', {
    description: 'Leg and hip strength: strengthens the buttocks and hips that drive each step.',
    instructions: 'Lie on your back with knees bent. Press through the feet to lift the hips into a straight line from shoulders to knees, pause, and lower slowly. One lift is one rep.',
    seconds: 150, reps: 15, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Lift with the buttocks, not the lower back. Stop if your back or hamstrings cramp or hurt.',
  }),
  e('wall-sit', 'Wall sit', 'conditioning', {
    description: 'Leg endurance: holding a low posture with the back against a wall.',
    instructions: 'Slide down a wall until the thighs are about parallel, knees over ankles, and hold while breathing steadily. Rest and repeat in short holds until the time is up.',
    seconds: 120, reps: null, difficulty: 1, intensity: 2, equipment: BW,
    safety: 'Do not go deeper than is comfortable for the knees. Stop if you feel knee pain.',
  }),
  e('step-ups', 'Step-ups', 'conditioning', {
    description: 'Leg strength and balance: single-leg strength for forward drive, using a low step or stair.',
    instructions: 'Step up onto a sturdy step, stand tall, and lower with control. Do half your reps leading with each leg. One step up and down is one rep.',
    seconds: 150, reps: 20, difficulty: 1, intensity: 2, equipment: BW,
    safety: 'Use a stable, non-slip step that is not too high. Hold a wall or rail if you need to.',
  }),
  e('skipping-rope', 'Skipping rope', 'conditioning', {
    description: 'Endurance and foot speed: light, rhythmic jumping for footwork and stamina.',
    instructions: 'Turn the rope with the wrists and jump just high enough to clear it, landing softly on the balls of the feet. Rest briefly whenever you trip or tire.',
    seconds: 180, reps: null, difficulty: 2, intensity: 2, equipment: FIT,
    safety: 'Use a suitable floor and shoes. Build up gradually and stop if calves, shins or knees hurt.',
  }),
  e('side-plank', 'Side plank', 'conditioning', {
    description: 'Core strength: strengthens the sides of the trunk for a steady posture.',
    instructions: 'Lie on your side on a forearm and lift the hips into a straight line. Hold while the form stays good, then change sides and hold for the same time. Bend the knees to make it easier.',
    seconds: 120, reps: null, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Stop if your shoulder or lower back hurts. Drop to the knees to make it easier.',
  }),
  e('dead-bug', 'Dead bug', 'conditioning', {
    description: 'Core control: slow opposite arm and leg movements with the lower back kept steady.',
    instructions: 'Lie on your back with arms up and knees bent at 90 degrees. Slowly lower one arm overhead and the opposite leg toward the floor, return, and switch. One movement on each side is one rep.',
    seconds: 120, reps: 16, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Keep the lower back on the floor. Reduce the range if it arches.',
  }),
  e('mountain-climbers', 'Mountain climbers', 'conditioning', {
    description: 'Speed and endurance: fast alternating knee drives in a plank position.',
    instructions: 'In a high plank, drive one knee toward the chest and switch legs quickly in a steady rhythm. Slow down before the form breaks. Each leg drive is one rep.',
    seconds: 120, reps: 40, difficulty: 2, intensity: 3, equipment: BW,
    safety: 'Demanding. Keep the hips level and stop if wrists or shoulders hurt, or if you feel dizzy.',
  }),
  e('single-leg-balance', 'Single-leg balance hold', 'conditioning', {
    description: 'Balance: strengthens the ankles and hips that keep your posture steady during footwork.',
    instructions: 'Stand next to a wall, lift one foot slightly, and hold with level hips and eyes on a fixed point. Change legs and hold for the same time.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Stand near a wall or chair so that you can catch yourself.',
    cues: ['Close your eyes for the last 10 seconds of each hold, close to a wall.', 'Stand on a folded towel to make the surface less stable.'],
  }),
  e('skater-hops', 'Skater hops', 'conditioning', {
    description: 'Speed and leg power: side-to-side hops with a soft, controlled landing.',
    instructions: 'Hop sideways from one leg to the other, landing softly with a bent knee and holding the landing for a moment. One hop is one rep.',
    seconds: 120, reps: 30, difficulty: 2, intensity: 3, equipment: BW,
    safety: 'Impact exercise. Use a non-slip surface, keep hops small, and stop if knees or ankles hurt.',
  }),
  e('quick-feet', 'Quick feet on the spot', 'conditioning', {
    description: 'Speed: fast, light foot taps on the balls of the feet.',
    instructions: 'Tap the feet quickly on the spot in short bursts, staying light and relaxed, with brief rests between bursts.',
    seconds: 120, reps: null, difficulty: 1, intensity: 2, equipment: BW,
    safety: 'Use a non-slip floor and stop if calves or shins hurt.',
  }),
  e('push-ups', 'Push-ups', 'conditioning', {
    description: 'Upper-body strength: chest, shoulders, arms and trunk for steady swings.',
    instructions: 'In a plank position, lower the chest toward the floor with control and press back up. Use the knees to make it easier. One push-up is one rep.',
    seconds: 150, reps: 12, difficulty: 2, intensity: 2, equipment: BW,
    safety: 'Keep the body in a straight line. Stop if wrists, elbows or shoulders hurt.',
  }),
  e('tenouchi-towel', 'Towel wringing (tenouchi grip)', 'conditioning', {
    description: 'Grip and forearm strength using a rolled towel, like the grip used on the shinai.',
    instructions: 'Hold a rolled towel with both hands as if gripping a shinai, wring it gently in one direction, release, and wring back the other way. Keep the shoulders relaxed. One squeeze and release is one rep.',
    seconds: 120, reps: 10, difficulty: 1, intensity: 1, equipment: BW,
    safety: 'Use only moderate effort. Stop if wrists or elbows hurt.',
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
  e('hip-flexor-stretch', 'Hip flexor stretch', 'recovery', {
    description: 'Release the front of the hips after lunging and stepping.',
    instructions: 'Kneel on one knee with the other foot forward, tuck the hips under, and shift forward until you feel a mild stretch. Hold 30 seconds, then change legs.',
    seconds: 150, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['cooldown'],
    safety: 'Stretch to mild tension only. Pad the knee on a hard floor.',
  }),
  e('quad-stretch', 'Quad stretch', 'recovery', {
    description: 'Stretch the thighs after footwork and leg conditioning.',
    instructions: 'Stand holding a wall, bend one knee and draw the heel gently toward the buttock. Hold 30 seconds per leg and breathe slowly.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['cooldown'],
    safety: 'Mild tension only. Do not pull on the ankle forcefully.',
  }),
  e('thoracic-rotation', 'Upper-back rotation', 'recovery', {
    description: 'Loosen the upper back and shoulders for swings, before or after practice.',
    instructions: 'On hands and knees, place one hand behind the head and rotate the upper body toward the ceiling. Return slowly and repeat, then change sides.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['warmup', 'cooldown'],
    safety: 'Move slowly within a comfortable range. Stop if you feel pinching.',
  }),
  e('warmup-march', 'Warm-up march and arm swings', 'recovery', {
    description: 'Gentle full-body warm-up to raise the heart rate before kendo practice.',
    instructions: 'March on the spot at an easy pace, add arm swings and circles, then small side-steps. Keep the effort light enough to talk comfortably.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['warmup'],
    safety: 'Start easy and build gradually.',
  }),
  e('deep-squat-mobility', 'Deep squat mobility', 'recovery', {
    description: 'Loosen the ankles, knees and hips with a supported deep squat.',
    instructions: 'Sit slowly into a comfortable deep squat holding a support if needed, keep heels down, hold briefly, and stand up slowly.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['warmup', 'cooldown'],
    safety: 'Stay within a pain-free range. Use support for balance.',
  }),
  e('child-pose-breathing', "Child's pose and breathing", 'recovery', {
    description: 'Slow breathing and a gentle back and hip release at the end of a session.',
    instructions: 'Kneel and fold forward with arms in front and forehead resting. Breathe slowly in through the nose and out through the mouth for several breaths, then rise slowly.',
    seconds: 120, reps: null, difficulty: 1, intensity: 1, equipment: BW, tags: ['cooldown'],
    safety: 'Pad the knees if needed and move out of the pose slowly.',
  }),
];

// Later additions, one compact row each: id|name|category|equipment|seconds|reps|difficulty|intensity|tags|purpose|starting position|steps|key points|mistakes|safety
const MORE = [
  'shomen-suburi|Shomen suburi (straight men cuts)|technique|SH|180|40|1|1||Build a straight, accurate men cut with the correct stopping height.|Chudan-no-kamae with a shinai and a safe ceiling height.|Raise overhead along the centre line;Cut forward and down to your own forehead height;Return to chudan and repeat, adding a step when comfortable|Squeeze the grip only as the cut finishes;Keep the left hand on the centre line|Pushing with the right arm;Stopping at a different height each time|Check the space overhead and around you.',
  'naname-buri|Naname-buri (diagonal swings)|technique|SH|180|30|1|2||Loosen the shoulders and train a correct blade angle with large diagonal swings.|Chudan-no-kamae with a shinai and wide clear space.|Raise overhead;Swing diagonally down to about knee height, alternating sides;Return overhead through the centre|Make large, smooth swings;Turn the wrists so the blade leads|Twisting the hips;Letting the tip hit the floor|Keep well clear of people and furniture.',
  'empty-naname-buri|Empty-hand naname-buri (no shinai)|technique|BW|180|30|1|1||Practise the diagonal swing path when travelling without a shinai.|Kamae with hands held as if gripping a shinai.|Raise both hands overhead;Bring them diagonally down, alternating sides;Return through the centre|Move from the shoulders;Keep the hips facing forward|Hands separating;Rushing|Stop if your shoulders hurt.',
  'hiki-men|Hiki-men (strike and retreat)|technique|SH|180|20|2|2||Coordinate a men cut with a quick backward step, returning to a safe distance.|Chudan-no-kamae, imagining close distance, with clear space behind.|Raise the shinai;Cut men as you step back with the left foot first;Keep retreating in balance with zanshin, then return|Cut and first step together;Stay upright|Leaning back;Cutting after the step has finished|Check the floor behind you before starting.',
  'empty-hiki-men|Strike-and-return footwork (no shinai)|technique|BW|180|20|1|2||Practise stepping in to strike and straight back out, without a shinai.|Kamae with empty hands, clear space in front and behind.|Step in and make a men cut with empty hands;Retreat with the left foot first and cut again;Settle in kamae|Hands and feet finish together;Same posture both ways|Feet crossing;Bobbing up and down|Check the floor behind you before starting.',
  'maai-control|Maai distance control drill|footwork|BW|180|12|1|1||Learn to hold and recover issoku-itto-no-maai, the one-step striking distance.|Kamae facing a mark on the wall or floor that stands for an opponent.|Step in to striking distance and pause;Step back out to a longer distance;Vary the order and check the distance each time|Move without lifting the head;Stay ready to strike at every pause|Creeping too close;Leaning instead of stepping|Keep steps small on slippery floors.',
  'bird-dog|Bird dog|conditioning|BW|120|16|1|1||Build trunk stability that keeps posture steady when striking.|On hands and knees, back flat.|Reach one arm and the opposite leg out;Hold briefly;Return and change sides|Hips stay level;Move slowly|Arching the lower back;Swinging the limbs|Use a mat or towel under the knees.',
  'single-leg-reach|Single-leg hinge and reach|conditioning|BW|150|12|2|1||Build single-leg stability and hip control for the push from the back leg.|Stand on one leg with a soft knee, near a wall.|Hinge at the hip and reach forward as the free leg goes back;Return to standing;Finish one side, then change|Back stays long;Hips stay square|Rounding the back;Locking the knee|Hold the wall if balance is unsteady.',
  'ytw-raises|Prone Y-T-W shoulder raises|conditioning|BW|150|12|1|1||Strengthen the upper back and shoulders that control the shinai.|Lie face down with the forehead on a towel.|Raise straight arms in a Y shape and lower;Repeat in a T shape;Repeat with elbows bent in a W shape|Lift from the shoulder blades;Keep the neck relaxed|Lifting too high;Shrugging|Stop if you feel shoulder pain.',
  'knee-to-wall|Knee-to-wall ankle stretch|recovery|BW|120||1|1|warmup,cooldown|Improve ankle bend for footwork and landing.|Face a wall in a short split stance.|Bend the front knee toward the wall with the heel down;Ease back;Repeat, then change sides|Heel stays down;Knee tracks over the toes|Heel lifting;Bouncing|Stay in a pain-free range.',
  'wall-slides|Wall slides for shoulders|recovery|BW|120||1|1|warmup|Open the shoulders before swinging.|Back against a wall, elbows bent.|Slide the arms up as far as comfortable;Slide down slowly;Repeat|Ribs stay down;Move slowly|Arching the back;Forcing the arms to the wall|Stop before any pinching pain.',
  'hip-90-90|90/90 hip switches|recovery|BW|120||1|1|warmup,cooldown|Improve hip rotation for stable stance and turning.|Sit with both knees bent, hands behind for support.|Lower both knees to one side;Come back to the middle;Lower to the other side|Move gently;Sit as tall as you can|Forcing the knees down;Holding the breath|Skip if your knees or hips hurt.'
].map((row) => {
  const [id, name, category, eq, seconds, reps, difficulty, intensity, tags, purpose, start, steps, keys, mistakes, safety] = row.split('|');
  const list = steps.split(';');
  return {
    ...e(id, name, category, {
      description: purpose, instructions: `${list.join('. ')}.`, safety,
      seconds: Number(seconds), reps: reps ? Number(reps) : null, difficulty: Number(difficulty), intensity: Number(intensity),
      equipment: eq === 'SH' ? SH : BW, tags: tags ? tags.split(',') : [],
    }),
    ...g(purpose, start, list, keys.split(';'), mistakes.split(';')),
  };
});
SEED_EXERCISES.push(...MORE);
