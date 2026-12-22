# Cantonese Tone Practice

[Open the live trainer](https://mattlau1.github.io/cantonese-tone-trainer/)

Learn to recognize the six Cantonese tones by ear and match them to their Jyutping numbers. The trainer works in a browser with no account or microphone required.

## How to practise

1. Play the labeled examples to hear the same syllable in each tone.
2. Choose which tones to practise. All six are on by default, and the selection applies to both the examples and the quiz.
3. Play a quiz clip and choose its tone number. The trainer shows the answer and Jyutping immediately.

The quiz shuffles 1,905 recorded syllables and cycles through the clips for your selected tones before repeating them.

Correct answers play a soft chime and start the next clip after half a second. After a mistake, replay the clip as needed and choose Next clip when ready.

## Progress

Accuracy and streak reset when you reload or change the selected tones. Statistics combine all tone selections and show daily accuracy for the last 14 practice days, all-time accuracy by tone and the three most frequent mix-ups. The trainer stores daily totals and answer counts only in this browser. Clearing site data erases this history. If storage is unavailable, new results last until reload.

## Run locally

From the repository root, run `python3 -m http.server 3000` and open `http://localhost:3000`. The repository includes the WAV files.

## Audio credits

The audio is from the [Chinese University of Hong Kong Cantonese dictionary](https://humanum.arts.cuhk.edu.hk/Lexis/lexi-can/), via [Timothy Choi's Cantonese Tone Trainer](https://github.com/tinnamchoi/cantonese-tone-trainer). The quiz interface and code were written for this project.
