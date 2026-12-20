// Each snippet runs inside main() with <stdio.h>, checked by compiling and running every one.
export const QUESTIONS = [
  {
    topic: 'Pointers',
    code: 'int x = 5;\nint *p = &x;\n*p = 9;\nprintf("%d", x);',
    answers: ['5', '9', 'the address of x'],
    correct: 1,
  },
  {
    topic: 'Arrays',
    code: 'int a[4] = {3, 6, 9, 12};\nprintf("%d", a[2]);',
    answers: ['9', '6', '12'],
    correct: 0,
  },
  {
    topic: 'Loops',
    code: 'int s = 0;\nfor (int i = 0; i < 4; i++)\n  s += i;\nprintf("%d", s);',
    answers: ['10', '4', '6'],
    correct: 2,
  },
  {
    topic: 'Bitwise',
    code: 'printf("%d", 6 & 3);',
    answers: ['7', '2', '5'],
    correct: 1,
  },
  {
    topic: 'Structs',
    code: 'struct pt { int x, y; };\nstruct pt p = {2, 7};\nstruct pt *q = &p;\nprintf("%d", q->y);',
    answers: ['7', '2', 'a compile error'],
    correct: 0,
  },
  {
    topic: 'Shifts',
    code: 'unsigned n = 1;\nn <<= 3;\nprintf("%u", n);',
    answers: ['3', '4', '8'],
    correct: 2,
  },
  {
    topic: 'Pointer arithmetic',
    code: 'int a[] = {10, 20, 30};\nint *p = a;\np++;\nprintf("%d", *p);',
    answers: ['11', '20', '30'],
    correct: 1,
  },
  {
    topic: 'Strings',
    code: 'char s[] = "hi";\nprintf("%zu", sizeof s);',
    answers: ['2', '8', '3'],
    correct: 2,
  },
];
