import numpy as np
from scipy import linalg
class Engine:
    def __init__(self):
        self.workspace = {}
    def set_variable(self, name, value):
        self.workspace[name] = value
    def get_variable(self, name):
        if name in self.workspace:
            return self.workspace[name]
        raise NameError(f"Variable '{name}' not found in workspace.")
    def perform_operation(self, op, left, right):
        if op == '+': return np.add(left, right)
        if op == '-': return np.subtract(left, right)
        if op == '*': return np.matmul(left, right) if isinstance(left, np.ndarray) or isinstance(right, np.ndarray) else np.multiply(left, right)
        if op == '/': return np.divide(left, right)
        raise ValueError(f"Unsupported operation: {op}")
    def list_variables(self):
        return list(self.workspace.keys())
    def clear_workspace(self):
        self.workspace.clear()
    def execute_linear_solve(self, A, b):
        return linalg.solve(A, b)