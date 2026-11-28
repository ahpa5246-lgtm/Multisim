import numpy as np

class NumericalEngine:
    """Numerical execution engine utilizing NumPy for linear algebra and matrix arithmetic operations."""
    def __init__(self, symbol_table):
        self.symbol_table = symbol_table

    def execute(self, ast_node):
        """Executes a node from the AST and updates the symbol table state."""
        if not ast_node:
            return None
        
        node_type = ast_node.get('type')
        
        if node_type == 'assignment':
            value = self._evaluate(ast_node['value'])
            self.symbol_table.set(ast_node['target'], value)
            return value
        
        return self._evaluate(ast_node)

    def _evaluate(self, node):
        """Internal evaluation logic for AST expressions."""
        if isinstance(node, dict):
            if node.get('type') == 'literal':
                try:
                    return float(node['value'])
                except ValueError:
                    return self.symbol_table.get(node['value'])
        return node

    def add_matrix(self, A, B):
        """Computes A + B using NumPy."""
        return np.add(A, B)

    def multiply_matrix(self, A, B):
        """Computes matrix multiplication A * B."""
        return np.matmul(A, B)

    def solve_linear_system(self, A, b):
        """Solves Ax = b for x."""
        return np.linalg.solve(A, b)