import { starterSlots, starterPatterns, emptyPattern } from './sounds.js';

// Lesson numbers match the faceplate. Convert to zero-based indices only at
// the engine boundary. A move can involve a held key, several pads or a knob.
const tap = (keys, title, why, tip) => ({
  keys: Array.isArray(keys) ? keys : [keys], title, why, tip,
});
const chord = (hold, ...args) => ({ ...tap(...args), hold });
const turn = (knob, title, why, goal, tip, hold) =>
  ({ ...tap('knob' + knob, title, why, tip), goal, hold });
// Judge percentage targets by the same rounded number the LCD shows.
const percent = v => Math.round(v * 100);
const play = (why) => ({ ...tap('play', 'Press play', why, 'Use the switch just above write in the right column.'), startsLoop: true });
const stop = (why = 'Listen for the loop to come around, then press play again.') =>
  tap('play', 'Stop the loop', why, 'The same play button starts and stops the pattern.');
const write = (on = true) => tap('write', on ? 'Turn write on' : 'Turn write off',
  on ? 'Tap write. The pads now show when the last sound plays.' : 'Tap write again. You can play sounds on the pads now.',
  'Tap the striped button at the bottom right and let go.');
const select = (n, why) => chord('sound', n, 'Hold sound + tap ' + n, why,
  'Keep a finger on sound at the top left. Tap ' + n + ' with a second finger, then let go.');
const check = (prompt, answer, wrong, explanation, sound) =>
  ({ prompt, answer, choices: [answer, ...wrong], explanation, sound });
const lesson = (id, name, icon, setup, moves, quiz) => ({ id, name, icon, setup, moves, quiz });

export const units = [
  { title: 'Find your sounds', color: 'orange', lessons: [
    lesson('drums', 'Meet the drums', 'drum', {}, [
      tap(1, 'Tap pad 1', 'Start with the kick. Listen for a deep, low thump.', 'Tap the first numbered switch, just below sound.'),
      tap(3, 'Tap pad 3', 'That higher crack is the snare. It cuts through the kick.'),
      tap(5, 'Tap pad 5', 'The short, bright tick is a closed hi-hat. It keeps time.'),
      tap([1, 3], 'Play 1, then 3', 'Try a kick followed by a snare. Leave a little space between them.'),
    ], check('Which drum do you hear?', 'Snare', ['Kick', 'Closed hi-hat'],
      'The snare has a sharp crack. The kick thumps and the hi-hat ticks.', [[9, 3]])),

    lesson('notes', 'Play a melody', 'note', {}, [
      select(2, 'Pick the keys sample. Slots 1–8 let you play a sample at different pitches.'),
      tap(8, 'Play pad 8', 'This pad plays the sample at its original pitch.'),
      tap(15, 'Jump up to pad 15', 'Hear the same sound an octave higher. An octave doubles the frequency.'),
      tap([8, 1], 'Play 8, then 1', 'Now go down an octave. The slower sample sounds lower and lasts longer.'),
    ], check('How does the second note compare to the first?', 'An octave lower', ['An octave higher', 'The same pitch'],
      'You heard pad 15, then 8. Halving playback speed lowers the pitch one octave.',
      [[2, 15], [2, 8]])),

    lesson('slices', 'Explore slices', 'slice', { slot: 2 }, [
      select(9, 'Slots 9–16 split a recording into slices. Each pad plays a different part.'),
      tap([1, 3, 4], 'Play 1, 3, then 4', 'Hear a kick, a snare and a clap. Each hit comes from one long drum sample.'),
      select(10, 'Switch drum kits. The pads now point to a different recording.'),
      tap(4, 'Play pad 4 again', 'Same pad, different slice. Listen for the change from the clap.'),
    ], check('You recorded a whole drum kit. Where can each pad play a separate hit?',
      'A drum slot, 9–16', ['A melodic slot, 1–8', 'The pattern bank'],
      'Drum slots divide audio into slices. Melodic slots change its pitch.')),

    lesson('sampling', 'Record a sample', 'mic', { mic: true }, [
      chord('rec', 7, 'Hold record + pad 7', 'Say a short “hey” while holding both. Let go to finish your take.',
        'Hold record first. Add pad 7 for a second, then release both.'),
      tap(8, 'Listen on pad 8', 'Your take is in melodic slot 7. Pad 8 plays it at its original speed.'),
      tap(15, 'Try pad 15', 'A higher note plays your sample faster. Listen to the change in length.'),
    ], check('How do you record into slot 7?', 'Hold record + 7', ['Hold sound + 7', 'Tap write, then 7'],
      'Record captures audio. Sound selects a slot you already have.')),
  ] },
  { title: 'Build your first beat', color: 'mint', lessons: [
    lesson('pulse', 'Four on the floor', 'grid', {}, [
      tap(1, 'Choose the kick', 'Tap pad 1. This is the sound you’ll place on the grid.'),
      write(),
      tap([1, 5, 9, 13], 'Tap 1, 5, 9, 13', 'Each row is one beat. Put a kick on the first step of every row.', 'Follow the first column from top to bottom. Lit pads are already in.'),
      play('Four evenly spaced kicks make a steady pulse called four on the floor.'),
      stop(),
    ], check('Which steps put a kick on every beat?', '1, 5, 9, 13', ['1, 2, 3, 4', '1 and 9'],
      'A bar has 16 steps here. Count four steps forward to get to the next beat.')),

    lesson('backbeat', 'Add a backbeat', 'drum', { beat: 'pulse' }, [
      tap(3, 'Choose the snare', 'Tap pad 3. Your practice pattern already has a kick on each beat.'),
      write(),
      tap([5, 13], 'Tap 5, then 13', 'These are beats two and four. Accenting them makes a backbeat.'),
      play('Listen for the kick and snare hitting together on alternating beats.'),
      stop(),
    ], check('Count four beats. Where do you hear the snare?', 'Two and four', ['One and three', 'Every beat'],
      'The snare answers the kick on beats two and four. That’s the backbeat.',
      [[9, 1], [9, 3], [9, 1], [9, 3]])),

    lesson('space', 'Leave some space', 'rest', { beat: 'backbeat' }, [
      tap(1, 'Select the kick', 'Tap pad 1. A pattern can hold several drum hits on a single step.'),
      write(),
      tap([5, 13], 'Remove kicks 5 and 13', 'Tap those lit steps. Only the kick disappears. The snare stays put.'),
      play('Hear the kick and snare taking turns now. A rest leaves space for another sound.'),
      stop(),
    ], check('How do you remove one kick without losing the snare?',
      'Select the kick and tap its lit step in write', ['Clear the whole pattern', 'Delete the kit'],
      'Write mode edits just the selected drum slice at that step.')),

    lesson('live', 'Record in time', 'record', { beat: 'basic' }, [
      play('Count along with the kick and snare. This time you’ll record as the beat plays.'),
      chord('write', 5, 'Hold write + tap 5', 'Add a hi-hat in time. The sequencer moves your tap to the nearest step.', 'Keep play running. Hold write while you tap the hi-hat, then let go.'),
      stop('Listen for your hi-hat to come back on the next pass. Press play to stop.'),
      write(),
      write(false),
    ], check('What does quantizing a live tap do?', 'Moves it to a nearby step', ['Makes it louder', 'Lowers its pitch'],
      'Quantizing lines up a performance with the timing grid.')),
  ] },
  { title: 'Make it move', color: 'blue', lessons: [
    lesson('swing', 'Tempo and swing', 'tempo', { beat: 'hats', bpm: 80 }, [
      play('Tempo is the speed of the beat. This pattern starts at 80 beats per minute.'),
      tap('tempo', 'Tap bpm once', 'The next preset is 120 BPM. Listen to the whole loop speed up.'),
      turn('B', 'Hold bpm + turn B up', 'Drag the right knob up to 140 BPM or more. B fine-tunes the tempo.',
        v => v >= 140, 'Hold bpm with one finger. Slide up on the right knob until you see at least 140.', 'tempo'),
      turn('A', 'Hold bpm + turn A up', 'Drag the left knob up to 50% swing or more. Hear every other hi-hat move later.',
        v => percent(v) >= 50, 'Hold bpm, then drag the left knob up until the display shows swing 50.', 'tempo'),
      stop('Swing changes the spacing between hits. Press play to stop.'),
    ], check('What does adding swing change?', 'The timing of alternating steps', ['The number of steps', 'The pitch of each hit'],
      'Swing delays alternating steps while the overall pulse stays steady.')),

    lesson('repeat', 'Double a hit', 'repeat', { beat: 'pulse' }, [
      tap(1, 'Tap the kick on 1', 'A step multiplier squeezes several hits into the time of one step.'),
      write(),
      chord(13, 'tempo', 'Hold 13 + tap bpm', 'Keep step 13 down and tap bpm once. The little m stands for multiplier.',
        'Press and hold lit pad 13. Tap bpm with your other hand and let go of both.'),
      play('Count the last beat of each bar. The kick plays twice in the same step.'),
      stop(),
    ], check('What does a 2× step multiplier do?', 'Plays two hits inside one step', ['Doubles the whole tempo', 'Copies a pattern twice'],
      'The other steps stay put. Only that hit repeats.')),

    lesson('effects', 'Perform with FX', 'bolt', { beat: 'starter' }, [
      play('An effect changes what you hear. With write off, the change is temporary.'),
      chord('fx', 9, 'Hold FX + pad 9', 'Hold both for a beat to hear a stutter. Release to go back to the dry sound.'),
      chord('fx', 15, 'Hold FX + pad 15', 'Keep both down to reverse little pieces of the loop. Then let go.'),
      stop('Press play to stop. The original pattern is still there.'),
    ], check('How would you keep an effect in the pattern?', 'Perform it with write on', ['Turn up knob A', 'Play it twice with write off'],
      'Write saves effects as the steps pass. With write off, they last only while held.')),

    lesson('chain', 'Chain two patterns', 'chain', { beat: 'pair' }, [
      chord('pattern', [1, 2], 'Hold pattern + tap 1, 2', 'Keep pattern down through both taps. This tells the sequencer what to play next.',
        'Hold pattern. Tap 1 and lift that finger, then tap 2. Release pattern last.'),
      play('The first bar has drums. The second adds fast hi-hats. Listen for the change.'),
      stop('After both patterns play, the chain repeats from the top. Tap play to stop.'),
    ], check('What does the chain 1, 1, 2 play?', 'Pattern 1 twice, then 2', ['One beat of each', 'Patterns 1 and 2 at the same time'],
      'Each number adds a full pattern to the chain, including repeated numbers.')),
  ] },
  { title: 'Shape your sound', color: 'violet', lessons: [
    lesson('tone', 'Pitch and level', 'knobs', { slot: 4 }, [
      tap(8, 'Play the glass on 8', 'On the tone page, knob A sets pitch and B sets the level of this sound.'),
      turn('A', 'Turn A down', 'Drag the left knob down to −5 or lower. Pitch is measured in semitones.',
        v => v <= -5, 'Start on the left knob and slide down about 50 pixels.'),
      tap(8, 'Play 8 again', 'Same pad, deeper sound. You changed the tuning of the whole sample.'),
      turn('B', 'Turn B down', 'Drag the right knob down to 40% or lower to soften this sound.',
        v => percent(v) <= 40, 'Slide down on the right knob. Watch the level on the display.'),
      tap(8, 'Compare on pad 8', 'The glass is quieter. The tuning you set with knob A stays the same.'),
    ], check('On the tone page, which control lowers just this sound’s volume?',
      'Knob B', ['Knob A', 'Hold bpm + a pad'],
      'B adjusts the selected sound. Holding bpm with a pad changes the master volume.')),

    lesson('filter', 'Filter the highs', 'filter', { slot: 3 }, [
      tap(8, 'Hear the chord on 8', 'Listen to the bright, buzzy top of this sound.'),
      tap('fx', 'Tap FX for filter', 'A filter lets some frequencies through and turns down others.'),
      turn('A', 'Turn A down', 'Drag the left knob down to low 65 or more. A low-pass filter softens the highs.',
        v => percent(-v) >= 65, 'Slide down until the display says low 65 or a higher number.'),
      tap(8, 'Play 8 again', 'Hear the darker tone. The low frequencies still come through.'),
    ], check('Which chord has the low-pass filter on?', 'The second chord', ['The first chord', 'Both chords'],
      'The second chord sounds darker because the low-pass filter reduces the highs.',
      [[3, 8, { cut: 0 }], [3, 8, { cut: -.67 }]])),

    lesson('trim', 'Trim a sample', 'slice', { slot: 3 }, [
      tap(8, 'Hear the whole chord', 'Tap pad 8. Notice the soft attack and long tail.'),
      tap('fx', 'Tap FX once', 'The first tap takes you from tone to filter.'),
      tap('fx', 'Tap FX again', 'Now you’re on trim. The waveform shows which part of the recording will play.'),
      turn('B', 'Shorten with knob B', 'Drag the right knob down to 25% length or less. Watch the waveform shrink.',
        v => percent(v) <= 25, 'Slide down on the right knob until length is 25 or lower.'),
      tap(8, 'Play the short cut', 'Tap 8 to hear the shorter chord. Knob A would move its start point.'),
    ], check('Which knob moves the start of a sample in trim mode?', 'Knob A', ['Knob B', 'The bpm button'],
      'A moves the start. B changes how much audio plays from there.')),

    lesson('finale', 'The beat challenge', 'cup', { slot: 2, challenge: true }, [
      select(9, 'Get the drum kit. Try this final beat from memory. The bulb reveals each move.'),
      tap(1, 'Find the kick', 'Play the low drum you used in the very first lesson.'),
      write(),
      tap([1, 9], 'Place two kicks', 'Put a kick on beats one and three.', 'Tap steps 1 and 9. Each row is one beat.'),
      write(false),
      tap(3, 'Find the snare', 'Choose the sharp drum that makes the backbeat.'),
      write(),
      tap([5, 13], 'Add the backbeat', 'Place the snare on beats two and four.', 'Tap steps 5 and 13.'),
      write(false),
      play('Hear the beat you built. Next you’ll add an effect without saving it.'),
      chord('fx', 15, 'Reverse the loop', 'Hold the reverse effect for a moment, then let go.', 'Hold FX and pad 15 together.'),
      stop('One last press of play to finish the challenge.'),
    ], check('Which pair did you use to play the reverse effect?', 'FX + 15', ['Write + 15', 'Sound + 15'],
      'FX + 15 reverses the audio. Your kick and snare stay in their original steps.')),
  ] },
];

export const lessons = units.flatMap(u => u.lessons);
export function practiceSong({ slot = 9, beat, bpm = 100 }, volume) {
  const pads = Array(16).fill(0).fill(7, 0, 8);
  const pats = beat === 'starter' ? starterPatterns() : Array.from({ length: 16 }, emptyPattern);
  const put = (pattern, pad, steps) => {
    for (const step of steps) pats[pattern - 1].steps[step - 1].push({ s: 8, p: pad - 1, l: {} });
  };
  if (beat && beat !== 'starter') {
    put(1, 1, ['pulse', 'backbeat'].includes(beat) ? [1, 5, 9, 13] : [1, 9]);
    if (beat !== 'pulse') put(1, 3, [5, 13]);
    if (beat === 'pair') pats[1] = structuredClone(pats[0]);
    if (beat === 'hats' || beat === 'pair') put(beat === 'pair' ? 2 : 1, 5, Array.from({ length: 16 }, (_, i) => i + 1));
  }
  return { slots: starterSlots(), pats, bpm, swing: 0, volume, slot: slot - 1, pads, chain: [0] };
}
