import ast
import re

class Parser:
    """Recursive descent parser for matrix-based syntax."""
    def __init__(self):
        self.tokens = []
        self.pos = 0

    def tokenize(self, code):
        """Simple regex tokenizer for matrix syntax."""
        token_specification = [
            ('NUMBER', r'\d+(\.\d*)?'),
            ('ASSIGN', r'='),
            ('ID', r'[A-Za-z_][A-Za-z0-9_]*'),
            ('OP', r'[+\-*/^]'),
            ('LBRACK', r'\['),
            ('RBRACK', r'\]'),
            ('SEMICOLON', r';'),
            ('SKIP', r'[ \t]+'),
            ('MISMATCH', r'.'),
        ]
        tok_regex = '|'.join('(?P<%s>%s)' % pair for pair in token_specification)
        tokens = []
        for mo in re.finditer(tok_regex, code):
            kind = mo.lastgroup
            value = mo.group()
            if kind == 'SKIP':
                continue
            elif kind == 'MISMATCH':
                raise SyntaxError(f'Unexpected character: {value}')
            tokens.append((kind, value))
        return tokens

    def parse(self, code):
        """Parses input into an AST node."""
        self.tokens = self.tokenize(code)
        self.pos = 0
        return self._statement()

    def _statement(self):
        if not self.tokens:
            return None
        if self.tokens[self.pos][0] == 'ID':
            name = self.tokens[self.pos][1]
            self.pos += 1
            if self.pos < len(self.tokens) and self.tokens[self.pos][0] == 'ASSIGN':
                self.pos += 1
                expr = self._expression()
                return {'type': 'assignment', 'target': name, 'value': expr}
        return self._expression()

    def _expression(self):
        node = {'type': 'literal', 'value': self.tokens[self.pos][1]}
        self.pos += 1
        return node