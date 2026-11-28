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
        np.testing.assert_array_equal(result, np.array(5.0))
        np.testing.assert_array_equal(self.symbol_table.get('x'), np.array(5.0))

    def test_matrix_addition(self):
        A = np.array([[1, 2], [3, 4]])
        B = np.array([[5, 6], [7, 8]])
        self.symbol_table.set('A', A)
        self.symbol_table.set('B', B)
        ast = self.parser.parse('A + B')
        result = self.engine.execute(ast)
        expected = np.array([[6, 8], [10, 12]])
        np.testing.assert_array_equal(result, expected)

    def test_binary_multiplication(self):
        A = np.array([[1, 2], [3, 4]])
        B = np.array([[2, 0], [1, 2]])
        self.symbol_table.set('A', A)
        self.symbol_table.set('B', B)
        ast = self.parser.parse('A * B')
        result = self.engine.execute(ast)
        expected = np.array([[4, 4], [10, 8]])
        np.testing.assert_array_equal(result, expected)

    def test_invalid_syntax(self):
        with self.assertRaises(SyntaxError):
            self.parser.parse('x = @ invalid')

    def test_undefined_variable(self):
        with self.assertRaises(NameError):
            self.symbol_table.get('nonexistent')

    def test_expression_chain(self):
        self.symbol_table.set('x', np.array(10))
        self.symbol_table.set('y', np.array(2))
        ast = self.parser.parse('x + y')
        result = self.engine.execute(ast)
        np.testing.assert_array_equal(result, np.array(12))

if __name__ == '__main__':
    unittest.main()