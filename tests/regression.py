#!/usr/bin/env python3
"""Regression checks against rules and a separate, uncached-board reference model."""

from functools import lru_cache
from pathlib import Path
import random
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
SOLVER = ROOT / 'build' / 'witty_solver'
INITIAL = (3, 3, 2)
LINES = ((0, 1, 2), (3, 4, 5), (6, 7, 8), (0, 3, 6),
         (1, 4, 7), (2, 5, 8), (0, 4, 8), (2, 4, 6))
FINAL_TRACE = ((1, 2), (5, 1), (9, 1), (2, 2), (3, 2), (4, 1),
               (4, 2), (7, 1), (8, 1), (9, 2), (6, 1), (4, 3),
               (5, 3), (6, 2), (6, 3), (3, 3))


def flip(board):
    return tuple(0 if not value else (value + 3 if value <= 3 else value - 3)
                 for value in board)


def line(board):
    return any(all(1 <= board[cell] <= 3 for cell in cells) for cells in LINES)


def visible_result(board):
    diff = sum(1 if 1 <= value <= 3 else -1 if value else 0 for value in board)
    return (diff > 0) - (diff < 0)


def legal(board, own, other):
    if line(board) or line(flip(board)):
        return ()
    first = board == (0,) * 9 and own == other == INITIAL
    result = []
    for cell, value in enumerate(board):
        for size in range(1, 4):
            if not own[size - 1] or (first and cell == 4 and size == 3):
                continue
            if not value or (value >= 4 and size > value - 3):
                result.append((cell, size))
    return tuple(result)


def play(board, own, other, move):
    cell, size = move
    updated = list(board)
    updated[cell] = size
    reserve = list(own)
    reserve[size - 1] -= 1
    return flip(updated), other, tuple(reserve)


@lru_cache(maxsize=None)
def reference(board, own, other, blocked='count'):
    if line(board):
        return 1
    if line(flip(board)):
        return -1
    choices = legal(board, own, other)
    if not choices:
        if blocked == 'pass' and legal(flip(board), other, own):
            return -reference(flip(board), other, own, blocked)
        return visible_result(board)
    return max(-reference(*play(board, own, other, move), blocked) for move in choices)


def query(board, own, other, blocked=None):
    args = [str(SOLVER), 'position', ''.join(map(str, board)),
            ''.join(map(str, own)), ''.join(map(str, other))]
    if blocked:
        args.append('--blocked=' + blocked)
    run = subprocess.run(args, capture_output=True, text=True, check=True)
    value = None
    choices = {}
    for output in run.stdout.splitlines():
        fields = output.split()
        if fields[:2] == ['position', 'value']:
            value = int(fields[2])
        elif fields and fields[0] == 'cell':
            choices[(int(fields[1]) - 1, int(fields[3]))] = int(fields[5])
    return value, choices, run.stdout


def replay(trace):
    state = ((0,) * 9, INITIAL, INITIAL)
    for cell, size in trace:
        move = (cell - 1, size)
        if move not in legal(*state):
            raise AssertionError('Illegal move in regression trace: ' + str(move))
        state = play(*state, move)
    return state


class RulesTests(unittest.TestCase):
    def test_initial_center_and_all_other_placements(self):
        board = (0,) * 9
        _, choices, _ = query(board, INITIAL, INITIAL)
        self.assertEqual(set(choices), set(legal(board, INITIAL, INITIAL)))
        self.assertEqual(len(choices), 26)
        self.assertNotIn((4, 3), choices)

    def test_center_large_allowed_after_first_move(self):
        state = replay(((5, 2),))
        _, choices, _ = query(*state)
        self.assertIn((4, 3), choices)

    def test_cover_requires_opponent_and_strictly_larger_size(self):
        for size in range(1, 4):
            state = replay(((1, size),))
            _, choices, _ = query(*state)
            with self.subTest(opponent_size=size):
                self.assertEqual({piece for (cell, piece) in choices if cell == 0},
                                 set(range(size + 1, 4)))
        state = replay(((1, 2), (9, 2)))
        _, choices, _ = query(*state)
        self.assertFalse(any(cell == 0 for cell, _ in choices))

    def test_all_sixteen_pieces_end_by_visible_count(self):
        state = replay(FINAL_TRACE)
        self.assertEqual(''.join(map(str, state[0])), '256633415')
        self.assertEqual(state[1:], ((0, 0, 0), (0, 0, 0)))
        self.assertFalse(line(state[0]) or line(flip(state[0])))
        self.assertEqual(visible_result(state[0]), -1)
        value, choices, output = query(*state)
        self.assertEqual(value, -1)
        self.assertEqual(choices, {})
        self.assertIn('terminal yes', output)

    def test_all_eight_lines_stop_play(self):
        for cells in LINES:
            outside = [cell for cell in range(9) if cell not in cells]
            trace = ((cells[0] + 1, 1), (outside[0] + 1, 1),
                     (cells[1] + 1, 1), (outside[1] + 1, 1),
                     (cells[2] + 1, 1))
            with self.subTest(cells=cells):
                state = replay(trace)
                value, choices, output = query(*state)
                self.assertEqual(value, -1)
                self.assertEqual(choices, {})
                self.assertIn('terminal yes', output)

    def test_blocked_with_reserves_ends_by_count(self):
        trace = ((1, 2), (4, 2), (2, 3), (3, 3), (6, 2),
                 (8, 2), (7, 2), (1, 3), (5, 3), (9, 2))
        state = replay(trace)
        self.assertEqual(state[1:], ((3, 0, 0), (3, 0, 0)))
        self.assertEqual(legal(*state), ())
        self.assertEqual(query(*state)[0], -1)

    def test_pass_policy_handles_one_player_blocked(self):
        trace = ((1, 2), (4, 2), (2, 3), (3, 2), (6, 2),
                 (8, 2), (7, 2), (1, 3), (5, 3), (9, 1))
        state = replay(trace)
        self.assertFalse(legal(*state))
        self.assertTrue(legal(flip(state[0]), state[2], state[1]))
        value, choices, output = query(*state, blocked='pass')
        self.assertEqual(value, reference(*state, 'pass'))
        self.assertEqual(choices, {})
        self.assertIn('forced_pass yes', output)
        self.assertNotIn('terminal yes', output)

    def test_invalid_arguments_are_rejected(self):
        invalid = [
            ['position', '0', '332', '332'],
            ['position', '00000000x', '332', '332'],
            ['position', '000000000', '333', '332'],
            ['position', '300000000', '332', '332'],
            ['position', '000060000', '332', '331'],
            ['position', '200000000', '322', '332'],
            ['position', '111444000', '032', '032'],
            ['position', '000000000', '332', '332', '--blocked=invalid'],
            ['unknown'],
        ]
        for args in invalid:
            with self.subTest(args=args):
                result = subprocess.run([str(SOLVER), *args], capture_output=True, text=True)
                self.assertEqual(result.returncode, 2)
                self.assertTrue(result.stderr.strip())
                self.assertNotIn('cell ', result.stdout)

    def test_opening_policy_keeps_all_twenty_five_replies_winning(self):
        result = subprocess.run([str(SOLVER), 'opening_check'], capture_output=True,
                                text=True, check=True)
        self.assertIn('checked 25 failed 0', result.stdout)

    def test_late_positions_and_every_legal_action_match_reference(self):
        rng = random.Random(20261125)
        checked, ties = 0, 0
        for _ in range(64):
            state = ((0,) * 9, INITIAL, INITIAL)
            for ply in range(17):
                board, own, other = state
                choices = legal(*state)
                if ply >= 12:
                    expected = reference(*state)
                    value, actual, _ = query(*state)
                    self.assertEqual(value, expected, state)
                    self.assertEqual(set(actual), set(choices), state)
                    for move in choices:
                        self.assertEqual(actual[move], -reference(*play(*state, move)),
                                         (state, move))
                    if not choices and not line(board) and not line(flip(board)):
                        ties += visible_result(board) == 0
                    checked += 1
                if not choices:
                    break
                # Legal, deliberately nonoptimal play reaches the stock/count cases.
                continuing = [move for move in choices
                              if not line(flip(play(*state, move)[0]))]
                candidates = continuing or choices
                weights = [4 ** (3 - move[1]) for move in candidates]
                state = play(*state, rng.choices(candidates, weights=weights)[0])
        self.assertGreater(checked, 20)
        self.assertGreater(ties, 0)
        print(f'Independent reference: {checked} late positions; {ties} terminal ties.')


if __name__ == '__main__':
    unittest.main(verbosity=2)
