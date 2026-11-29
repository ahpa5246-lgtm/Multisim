import unittest
import numpy as np
from core.engine import Engine
from core.interpreter import OpenMatrixParser

class TestArithmetic(unittest.TestCase):
    def setUp(self):
        self.engine = Engine()
        self.parser = OpenMatrixParser(self.engine)

    def test_basic_addition(self):
        self.parser.parse('a = 5 + 3 ;')
        self.assertEqual(self.engine.get_variable('a'), 8.0)

    def test_multiplication_order(self):
        self.parser.parse('b = 2 * 4 ;')
        self.assertEqual(self.engine.get_variable('b'), 8.0)

    def test_matrix_operations(self):
        self.engine.set_variable('A', np.array([[1, 2], [3, 4]]))
        self.engine.set_variable('B', np.array([[5, 6], [7, 8]]))
        result = self.engine.perform_operation('*', self.engine.get_variable('A'), self.engine.get_variable('B'))
        expected = np.array([[19, 22], [43, 50]])
        np.testing.assert_array_equal(result, expected)

    def test_linear_solve(self):
        A = np.array([[3, 1], [1, 2]])
        b = np.array([9, 8])
        x = self.engine.execute_linear_solve(A, b)
        expected = np.array([2, 3])
        np.testing.assert_allclose(x, expected)

if __name__ == '__main__':
    unittest.main()