import ply.lex as lex
import ply.yacc as yacc
import numpy as np
from core.engine import Engine
class OpenMatrixLexer:
    tokens = ('NUMBER', 'IDENTIFIER', 'PLUS', 'MINUS', 'TIMES', 'DIVIDE', 'EQUALS', 'LPAREN', 'RPAREN', 'SEMICOLON')
    t_PLUS = r'\+'
    t_MINUS = r'-'
    t_TIMES = r'\*'
    t_DIVIDE = r'/'
    t_EQUALS = r'='
    t_LPAREN = r'\('
    t_RPAREN = r'\)'
    t_SEMICOLON = r';'
    t_ignore = ' \t'
    def t_NUMBER(self, t):
        r'\d+(\.\d+)?'
        t.value = float(t.value)
        return t
    def t_IDENTIFIER(self, t):
        r'[a-zA-Z_][a-zA-Z0-9_]*'
        return t
    def t_error(self, t):
        raise SyntaxError(f'Illegal character {t.value[0]}')
    def __init__(self):
        self.lexer = lex.lex(module=self)
class OpenMatrixParser:
    tokens = OpenMatrixLexer.tokens
    def __init__(self, engine):
        self.engine = engine
        self.parser = yacc.yacc(module=self)
    def p_statement_assign(self, p):
        'statement : IDENTIFIER EQUALS expression SEMICOLON'
        self.engine.set_variable(p[1], p[3])
    def p_expression_binop(self, p):
        '''expression : expression PLUS expression
                      | expression MINUS expression
                      | expression TIMES expression
                      | expression DIVIDE expression'''
        if p[2] == '+': p[0] = p[1] + p[3]
        elif p[2] == '-': p[0] = p[1] - p[3]
        elif p[2] == '*': p[0] = p[1] * p[3]
        elif p[2] == '/': p[0] = p[1] / p[3]
    def p_expression_number(self, p):
        'expression : NUMBER'
        p[0] = p[1]
    def p_expression_name(self, p):
        'expression : IDENTIFIER'
        p[0] = self.engine.get_variable(p[1])
    def p_error(self, p):
        raise SyntaxError('Syntax error at ' + str(p))
    def parse(self, code):
        return self.parser.parse(code)