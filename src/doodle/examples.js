/**
 * Drawings in the format that `picture.ts` reads. The AI learns the format from the first few,
 * and Lefty falls back on all of them when the AI can't be reached.
 */
export const EXAMPLES = {
  cat: `curve 104 98 126 96 130 78 122 66
oval 80 90 27 23 gray
poly 58 50 60 22 76 37 gray
poly 102 50 100 22 84 37 gray
oval 80 52 26 21 gray
oval 70 49 5 6 white
oval 90 49 5 6 white
oval 71 50 2 4 black
oval 91 50 2 4 black
poly 77 57 83 57 80 61 black
curve 80 61 76 66 71 63
curve 80 61 84 66 89 63
line 62 58 42 54
line 62 61 42 63
line 98 58 118 54
line 98 61 118 63
oval 68 110 9 5 white
oval 92 110 9 5 white`,
  boat: `box 0 86 160 34 light
oval 132 22 11 11 white
line 76 20 76 84 thick
poly 80 24 80 74 118 74 white
poly 72 32 72 74 44 74 stripes
poly 36 82 124 82 110 100 50 100 dark
curve 4 100 14 96 24 100 34 96
curve 122 108 132 104 142 108 152 104`,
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
