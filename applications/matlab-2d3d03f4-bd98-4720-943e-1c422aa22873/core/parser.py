import re

class Parser:
    def __init__(self):
        self.tokens = []
        self.pos = 0

    def tokenize(self, code):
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
            if kind == 'SKIP': continue
            if kind == 'MISMATCH': raise SyntaxError(f'Unexpected: {value}')
            tokens.append((kind, value))
        return tokens

    def parse(self, code):
        self.tokens = self.tokenize(code)
        self.pos = 0
        return self._statement()

    def _statement(self):
        if not self.tokens: return None
        if self.tokens[self.pos][0] == 'ID' and self.pos + 1 < len(self.tokens) and self.tokens[self.pos+1][0] == 'ASSIGN':
            name = self.tokens[self.pos][1]
            self.pos += 2
            return {'type': 'assignment', 'target': name, 'value': self._expression()}
        return self._expression()

    def _expression(self):
        left = self._term()
        while self.pos < len(self.tokens) and self.tokens[self.pos][0] == 'OP':
            op = self.tokens[self.pos][1]
            self.pos += 1
            right = self._term()
            left = {'type': 'binary_op', 'left': left, 'operator': op, 'right': right}
        return left

    def _term(self):
        token = self.tokens[self.pos]
        if token[0] == 'NUMBER':
            self.pos += 1
            return {'type': 'literal', 'value': float(token[1])}
        if token[0] == 'ID':
            self.pos += 1
            return {'type': 'literal', 'value': token[1]}
        if token[0] == 'LBRACK':
            return self._matrix()
        raise SyntaxError(f'Unexpected token: {token}')

    def _matrix(self):
        self.pos += 1
        rows = []
        curr_row = []
        while self.pos < len(self.tokens) and self.tokens[self.pos][0] != 'RBRACK':
            if self.tokens[self.pos][0] == 'NUMBER':
                curr_row.append(float(self.tokens[self.pos][1]))
                self.pos += 1
            elif self.tokens[self.pos][0] == 'SEMICOLON':
                rows.append(curr_row)
                curr_row = []
                self.pos += 1
            else: self.pos += 1
        rows.append(curr_row)
        self.pos += 1
        return {'type': 'matrix_literal', 'value': rows}