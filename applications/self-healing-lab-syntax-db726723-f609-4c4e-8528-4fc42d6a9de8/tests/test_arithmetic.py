import unittest
from arithmetic import multiply
class ArithmeticTests(unittest.TestCase):
    def test_product(self):
        self.assertEqual(multiply(6, 7), 42)
