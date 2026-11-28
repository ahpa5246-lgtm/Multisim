import unittest
import numpy as np
from core.engine import NumericalEngine
from core.symbol_table import SymbolTable
from core.parser import Parser

class TestEngine(unittest.TestCase):
    def setUp(self):
        self.symbol_table = SymbolTable()
        self.engine = NumericalEngine(self.symbol_table)
        self.parser = Parser()

    def test_basic_assignment(self):
        ast = self.parser.parse('x = 5')
        result = self.engine.execute(ast)
        self.assertEqual(result, 5.0)
        self.assertEqual(self.symbol_table.get('x'), 5.0)

    def test_matrix_addition(self):
        A = np.array([[1, 2], [3, 4]])
        B = np.array([[5, 6], [7, 8]])
        result = self.engine.add_matrix(A, B)
        expected = np.array([[6, 8], [10, 12]])
        np.testing.assert_array_equal(result, expected)

    def test_matrix_multiplication(self):
        A = np.array([[1, 2], [3, 4]])
        B = np.array([[2, 0], [1, 2]])
        result = self.engine.multiply_matrix(A, B)
        expected = np.array([[4, 4], [10, 8]])
        np.testing.assert_array_equal(result, expected)

    def test_linear_solve(self):
        A = np.array([[3, 1], [1, 2]])
        b = np.array([9, 8])
        x = self.engine.solve_linear_system(A, b)
        np.testing.assert_allclose(np.dot(A, x), b)

    def test_invalid_syntax(self):
        with self.assertRaises(SyntaxError):
            self.parser.parse('x = @ invalid')

    def test_undefined_variable(self):
        with self.assertRaises(NameError):
            self.symbol_table.get('nonexistent')

if __name__ == '__main__':
    unittest.main()