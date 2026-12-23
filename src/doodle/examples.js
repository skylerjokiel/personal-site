/**
 * Drawings in the format that `picture.ts` reads. The AI learns the format from the first three,
 * and Lefty falls back on all of them when the AI can't be reached.
 */
export const EXAMPLES = {
  cat: `tail: curve 104 98 126 96 130 78 122 66 thick
body: oval 80 90 27 23 gray
left ear: poly 58 50 60 20 78 36 gray
right ear: poly 102 50 100 20 82 36 gray
head: oval 80 52 28 22 white
left eye: oval 69 49 4 6 black
right eye: oval 91 49 4 6 black
left glint: oval 70 47 1 1 white
right glint: oval 92 47 1 1 white
nose: poly 77 57 83 57 80 61 black
mouth: curve 80 61 76 66 71 63
mouth: curve 80 61 84 66 89 63
whisker: line 60 58 40 54
whisker: line 60 61 40 63
whisker: line 100 58 120 54
whisker: line 100 61 120 63
left paw: oval 68 110 9 5 white
right paw: oval 92 110 9 5 white`,
  horse: `ground: line 0 112 159 112
tail: blob 42 58 28 64 24 88 32 92 38 72 46 66 black
far back leg: box 56 74 7 34 dark
far front leg: box 94 74 7 34 dark
body: oval 74 66 34 18 light
near back leg: box 46 72 8 40 light
near front leg: box 100 72 8 40 light
neck: poly 88 58 108 24 122 34 108 72 light
mane: blob 106 18 94 34 86 52 92 56 104 36 112 24 black
ear: poly 110 20 113 8 119 20 light
head: blob 106 22 118 18 134 32 142 42 136 50 124 44 110 38 light
eye: oval 119 28 2 2 black
nostril: oval 136 43 1 1 black
mouth: line 128 47 136 45
hoof: box 46 107 9 5 black
hoof: box 100 107 9 5 black`,
  boat: `sea: box 0 86 160 34 light
sun: oval 132 22 11 11 white
mast: line 76 20 76 84 thick
big sail: poly 80 24 80 74 118 74 white
small sail: poly 72 32 72 74 44 74 stripes
hull: poly 36 82 124 82 110 100 50 100 dark
wave: curve 4 100 14 96 24 100 34 96
wave: curve 122 108 132 104 142 108 152 104`,
  house: `line 0 104 159 104
box 44 56 72 48 white
poly 36 56 80 22 124 56 bricks
box 98 24 9 20 dark
curve 102 20 106 14 100 9 105 4
box 72 76 16 28 dark
oval 84 91 1 1 white
box 52 66 13 13 white
line 58 66 58 78
line 52 72 64 72
box 95 66 13 13 white
line 101 66 101 78
line 95 72 107 72
box 17 82 5 22 dark
oval 19 72 12 16 gray`,
  flower: `curve 80 62 78 84 82 112 thick
blob 81 100 98 82 108 84 100 98 dark
blob 80 94 62 78 53 82 62 95 dark
oval 80 26 11 13 white
oval 62 38 13 11 white
oval 98 38 13 11 white
oval 68 57 12 12 white
oval 92 57 12 12 white
oval 80 43 11 11 gray
line 0 113 159 113`,
  face: `oval 80 60 46 46 white
oval 64 48 5 8 black
oval 96 48 5 8 black
curve 54 70 66 86 80 90 94 86 106 70 thick
line 50 68 57 72
line 103 72 110 68`,
};
