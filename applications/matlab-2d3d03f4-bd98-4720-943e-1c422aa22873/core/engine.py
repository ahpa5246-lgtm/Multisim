import numpy as np
import operator

class NumericalEngine:
    """Numerical execution engine utilizing NumPy for linear algebra and matrix arithmetic operations with sandboxed evaluation."""
    def __init__(self, symbol_table):
        self.symbol_table = symbol_table
        self.operators = {
            '+': operator.add,
            '-': operator.sub,
            '*': operator.matmul,
            '/': np.divide,
            '^': np.power
        }

    def execute(self, ast_node):
        """Executes a node from the AST and updates the symbol table state."""
        if not ast_node:
            return None
        
        node_type = ast_node.get('type')
        
        if node_type == 'assignment':
            val = self._evaluate(ast_node['value'])
            self.symbol_table.set(ast_node['target'], val)
            return val
        
        return self._evaluate(ast_node)

    def _evaluate(self, node):
        """Internal evaluation logic for AST expressions with sandbox constraints."""
        if not isinstance(node, dict):
            return node

        ntype = node.get('type')
        
        if ntype == 'literal':
            val = node.get('value')
            if isinstance(val, (int, float)):
                return np.array(val)
            return self.symbol_table.get(val)
            
        if ntype == 'binary_op':
            left = self._evaluate(node['left'])
            right = self._evaluate(node['right'])
            op = self.operators.get(node['operator'])
            if op:
                return op(left, right)
            raise ValueError(f"Unsupported operator: {node['operator']}")
            
        if ntype == 'matrix_literal':
            return np.array(node['value'])
            
        return None

    def solve_linear_system(self, A, b):
        """Solves Ax = b for x using NumPy linear algebra backend."""
        return np.linalg.solve(np.array(A), np.array(b))