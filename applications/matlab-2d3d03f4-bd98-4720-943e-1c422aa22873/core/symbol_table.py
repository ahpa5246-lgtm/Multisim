import numpy as np

class SymbolTable:
    """Manages persistent workspace state and variable scoping during script execution."""
    def __init__(self):
        self._symbols = {}

    def set(self, name, value):
        """Sets the value of a symbol in the workspace."""
        if not isinstance(name, str):
            raise TypeError(f"Variable name must be a string, got {type(name).__name__}")
        self._symbols[name] = value

    def get(self, name):
        """Retrieves the value of a symbol from the workspace."""
        if name not in self._symbols:
            raise NameError(f"Undefined function or variable '{name}'.")
        return self._symbols[name]

    def exists(self, name):
        """Checks if a symbol exists in the workspace."""
        return name in self._symbols

    def delete(self, name):
        """Removes a symbol from the workspace."""
        if name in self._symbols:
            del self._symbols[name]
        else:
            raise NameError(f"Variable '{name}' does not exist.")

    def get_all(self):
        """Returns a dictionary of all defined symbols."""
        return {k: v for k, v in self._symbols.items()}

    def clear(self):
        """Clears all symbols from the workspace."""
        self._symbols.clear()

    def get_info(self):
        """Returns metadata for workspace browser display."""
        info = {}
        for name, value in self._symbols.items():
            if isinstance(value, np.ndarray):
                info[name] = {'type': 'matrix', 'size': value.shape, 'class': value.dtype.name}
            else:
                info[name] = {'type': 'scalar', 'size': (1, 1), 'class': type(value).__name__}
        return info