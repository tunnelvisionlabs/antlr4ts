/*!
 * Copyright 2016 The ANTLR Project. All rights reserved.
 * Licensed under the BSD-3-Clause license. See LICENSE file in the project root for license information.
 */

import * as assert from "assert";
import {
	CharStreams,
	CommonToken,
	IncrementalParser,
	IncrementalParserData,
	IncrementalParserRuleContext,
	IncrementalTokenStream,
	TokenChangeType,
	XPath,
} from "antlr4ts";
import { TestIncremental1Lexer } from "./gen/incremental/TestIncremental1Lexer";
import {
	DigitsContext,
	IdentifierContext,
	TestIncremental1Parser,
} from "./gen/incremental/TestIncremental1Parser";
import { TestIncrementalJavaLexer } from "./gen/incremental/TestIncrementalJavaLexer";
import {
	ClassOrInterfaceModifiersContext,
	ExpressionContext,
	FormalParametersContext,
	LiteralContext,
	ModifiersContext,
	TestIncrementalJavaParser,
} from "./gen/incremental/TestIncrementalJavaParser";

const SAMPLE_TEXT_1 = "foo 5555 foo 5555 foo";
const EXPECTED_TREE_1 =
	"(program (identifier foo) (digits 5555) (identifier foo) (digits 5555) (identifier foo))";
// In all of our expectations, the reused pieces come first and the modified pieces are after them.
const CHILD_EXPECTATIONS_1: ContextExpectation[] = [
	{
		class: IdentifierContext,
		startTokenIndex: 0,
		stopTokenIndex: 0,
		tree: "(identifier foo)",
	},
	{
		class: DigitsContext,
		startTokenIndex: 2,
		stopTokenIndex: 2,
		tree: "(digits 5555)",
	},
	{
		class: IdentifierContext,
		startTokenIndex: 4,
		stopTokenIndex: 4,
		tree: "(identifier foo)",
	},
	{
		class: DigitsContext,
		startTokenIndex: 6,
		stopTokenIndex: 6,
		tree: "(digits 5555)",
	},
	{
		class: IdentifierContext,
		startTokenIndex: 8,
		stopTokenIndex: 8,
		tree: "(identifier foo)",
	},
];
const SAMPLE_DELETED_TEXT_2 = "foo 5555 5555 foo";
const EXPECTED_TREE_2 =
	"(program (identifier foo) (digits 5555) (digits 5555) (identifier foo))";

const CHILD_EXPECTATIONS_2: ContextExpectation[] = [
	{
		class: IdentifierContext,
		startTokenIndex: 0,
		stopTokenIndex: 0,
		tree: "(identifier foo)",
	},
	{
		class: DigitsContext,
		startTokenIndex: 2,
		stopTokenIndex: 2,
		tree: "(digits 5555)",
	},
	{
		class: DigitsContext,
		startTokenIndex: 4,
		stopTokenIndex: 4,
		tree: "(digits 5555)",
	},
	{
		class: IdentifierContext,
		startTokenIndex: 6,
		stopTokenIndex: 6,
		tree: "(identifier foo)",
	},
];
const SAMPLE_ADDED_TEXT_3 = "foo 5555 foo 5555 foo foo";
const EXPECTED_TREE_3 =
	"(program (identifier foo) (digits 5555) (identifier foo) (digits 5555) (identifier foo) (identifier foo))";

const CHILD_EXPECTATIONS_3: ContextExpectation[] = [
	{
		class: IdentifierContext,
		startTokenIndex: 0,
		stopTokenIndex: 0,
		tree: "(identifier foo)",
	},
	{
		class: DigitsContext,
		startTokenIndex: 2,
		stopTokenIndex: 2,
		tree: "(digits 5555)",
	},
	{
		class: IdentifierContext,
		startTokenIndex: 4,
		stopTokenIndex: 4,
		tree: "(identifier foo)",
	},
	{
		class: DigitsContext,
		startTokenIndex: 6,
		stopTokenIndex: 6,
		tree: "(digits 5555)",
	},
	{
		class: IdentifierContext,
		startTokenIndex: 8,
		stopTokenIndex: 8,
		tree: "(identifier foo)",
	},
	{
		class: IdentifierContext,
		startTokenIndex: 10,
		stopTokenIndex: 10,
		tree: "(identifier foo)",
	},
];
interface ContextExpectation {
	tree: string;
	startTokenIndex: number;
	stopTokenIndex: number;
	class: any; // Instanceof requires this be an any
	epoch?: number;
}

interface XPathExpectation {
	xpathRule: string;
	tree: string;
	class: any;
	epoch?: number;
}
const JAVA_PROGRAM_1 =
	'\npublic class HelloWorld {\n\n    public static void main(String[] args) {\n        // Prints "Hello, World" to the terminal window.\n        System.out.println("Hello, World");\n    }\n\n}\n';
const JAVA_EXPECTED_TREE_1 =
	'(compilationUnit (typeDeclaration (classOrInterfaceDeclaration (classOrInterfaceModifiers (classOrInterfaceModifier public)) (classDeclaration (normalClassDeclaration class HelloWorld (classBody { (classBodyDeclaration (modifiers (modifier public) (modifier static)) (memberDecl void main (methodDeclaratorRest (formalParameters ( (formalParameterDecls variableModifiers (type (classOrInterfaceType String) [ ]) (formalParameterDeclsRest (variableDeclaratorId args))) )) (methodBody (block { (blockStatement (statement (statementExpression (expression (expression (expression (expression (primary System)) . out) . println) ( (expressionList (expression (primary (literal "Hello, World")))) ))) ;)) }))))) }))))) <EOF>)';
const JAVA_PROGRAM_2 =
	'\npublic class HelloWorld {\n\n    public static void main(String[] args) {\n        // Prints "Hello, World" to the terminal window.\n        System.out.println("Hello");\n    }\n\n}\n';
const JAVA_EXPECTED_TREE_2 =
	'(compilationUnit (typeDeclaration (classOrInterfaceDeclaration (classOrInterfaceModifiers (classOrInterfaceModifier public)) (classDeclaration (normalClassDeclaration class HelloWorld (classBody { (classBodyDeclaration (modifiers (modifier public) (modifier static)) (memberDecl void main (methodDeclaratorRest (formalParameters ( (formalParameterDecls variableModifiers (type (classOrInterfaceType String) [ ]) (formalParameterDeclsRest (variableDeclaratorId args))) )) (methodBody (block { (blockStatement (statement (statementExpression (expression (expression (expression (expression (primary System)) . out) . println) ( (expressionList (expression (primary (literal "Hello")))) ))) ;)) }))))) }))))) <EOF>)';
const JAVA_PROGRAM_2_EXPECTATIONS: XPathExpectation[] = [
	{
		class: ClassOrInterfaceModifiersContext,
		tree: "(classOrInterfaceModifiers (classOrInterfaceModifier public))",
		xpathRule: "//classOrInterfaceModifiers",
	},
	{
		class: FormalParametersContext,
		tree:
			"(formalParameters ( (formalParameterDecls variableModifiers (type (classOrInterfaceType String) [ ]) (formalParameterDeclsRest (variableDeclaratorId args))) ))",
		xpathRule: "//formalParameters",
	},
	{
		class: ModifiersContext,
		tree: "(modifiers (modifier public) (modifier static))",
		xpathRule: "//modifiers",
	},
	/* This requires reusing individual recursion contexts */
	/*
	{
		class: ExpressionContext,
		tree: "System.out.println",
		xpathRule: "//statementExpression/expression/expression",
	},*/
	{
		class: LiteralContext,
		tree: '(literal "Hello")',
		xpathRule: "//expression/primary/literal",
	},
];
// We have to disable the unsafe any warning because instanceof requires an any type on the RHS.
/* tslint:disable:no-unsafe-any */
describe("TestIncremental", function () {
	// Verify a set of xpath expectations against the parse tree
	function verifyXPathExpectations(
		parser: IncrementalParser,
		parseTree: IncrementalParserRuleContext,
		expectations: XPathExpectation[],
	) {
		for (const expectation of expectations) {
			for (const XPathMatch of XPath.findAll(
				parseTree,
				expectation.xpathRule,
				parser,
			)) {
				assert.ok(
					XPathMatch instanceof expectation.class,
					"Class of context is wrong",
				);

				const incCtx = XPathMatch as IncrementalParserRuleContext;
				assert.strictEqual(
					incCtx.toStringTree(parser),
					expectation.tree,
					"Tree of context is wrong",
				);
				if (expectation.epoch) {
					assert.strictEqual(
						incCtx.epoch,
						expectation.epoch,
						"Epoch of context is wrong",
					);
				}
			}
		}
	}
	// Verify a set of context expectations against an array of contexts
	function verifyContextExpectations(
		parser: IncrementalParser,
		data: IncrementalParserRuleContext[],
		expectations: ContextExpectation[],
	) {
		assert.strictEqual(expectations.length, data.length);
		for (let i = 0; i < expectations.length; ++i) {
			assert.ok(
				data[i] instanceof expectations[i].class,
				`Class of context ${i} is wrong`,
			);
			assert.strictEqual(
				data[i].start.tokenIndex,
				expectations[i].startTokenIndex,
				`Start token of context ${i} is wrong`,
			);
			assert.ok(data[i].stop);
			assert.strictEqual(
				data[i].stop!.tokenIndex,
				expectations[i].stopTokenIndex,
				`Stop token of context ${i} is wrong`,
			);
			assert.strictEqual(
				data[i].toStringTree(parser),
				expectations[i].tree,
				`Tree of context ${i} is wrong`,
			);
			if (expectations[i].epoch) {
				assert.strictEqual(
					data[i].epoch,
					expectations[i].epoch,
					`Epoch of context ${i} is wrong`,
				);
			}
		}
	}
	// Test that the incremental parser works in non-incremental mode.
	it("testBasicIncrementalParse", function () {
		// Create a parser and verify the result is sane
		const inputStream = CharStreams.fromString(SAMPLE_TEXT_1);
		const lexer = new TestIncremental1Lexer(inputStream);
		const tokenStream = new IncrementalTokenStream(lexer);
		const parser = new TestIncremental1Parser(tokenStream);
		const startingEpoch = parser.parserEpoch;
		const firstTree = parser.program();

		// Make sure the parse tree text is right
		assert.strictEqual(firstTree.toStringTree(parser), EXPECTED_TREE_1);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 8);
		assert.strictEqual(firstTree.childCount, 5);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);
		verifyContextExpectations(
			parser,
			firstTree.children as IncrementalParserRuleContext[],
			CHILD_EXPECTATIONS_1,
		);
	});

	// Test that reparsing with no changes reuses the parse tree
	it("testBasicIncrementalReparse", function () {
		// Create a parser and verify the result is sane
		let inputStream = CharStreams.fromString(SAMPLE_TEXT_1);
		let lexer = new TestIncremental1Lexer(inputStream);
		let tokenStream = new IncrementalTokenStream(lexer);
		let parser = new TestIncremental1Parser(tokenStream);
		const startingEpoch = parser.parserEpoch;
		const firstTree = parser.program();

		// Add the correct epoch to all expectations
		for (const expectation of CHILD_EXPECTATIONS_1) {
			expectation.epoch = startingEpoch;
		}

		// Make sure the parse tree text is right
		assert.strictEqual(firstTree.toStringTree(parser), EXPECTED_TREE_1);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 8);
		assert.strictEqual(firstTree.childCount, 5);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);
		verifyContextExpectations(
			parser,
			firstTree.children as IncrementalParserRuleContext[],
			CHILD_EXPECTATIONS_1,
		);

		// Add the correct epoch to all expectations
		for (const expectation of CHILD_EXPECTATIONS_1) {
			expectation.epoch = startingEpoch;
		}
		// Reparse with no changes
		inputStream = CharStreams.fromString(SAMPLE_TEXT_1);
		lexer = new TestIncremental1Lexer(inputStream);
		tokenStream = new IncrementalTokenStream(lexer);
		const parserData = new IncrementalParserData(tokenStream, [], firstTree);
		parser = new TestIncremental1Parser(tokenStream, parserData);
		const secondTree = parser.program();
		// Make sure the parse tree text is right
		assert.strictEqual(secondTree.toStringTree(parser), EXPECTED_TREE_1);

		// Make sure the parse tree looks correct
		assert.strictEqual(secondTree.start.tokenIndex, 0);
		assert.strictEqual(secondTree.stop!.tokenIndex, 8);
		assert.strictEqual(secondTree.childCount, 5);
		assert.ok(secondTree instanceof IncrementalParserRuleContext);

		// All data should have come from the original parser
		// Verify that and that the current epoch was incremented
		assert.strictEqual(secondTree.epoch, startingEpoch);
		verifyContextExpectations(
			parser,
			secondTree.children as IncrementalParserRuleContext[],
			CHILD_EXPECTATIONS_1,
		);
	});

	// Test that reparsing with a delete reuses data not deleted.
	it("testBasicIncrementalDeleteWithWhitespace", function () {
		// Create a parser and verify the result is sane
		let inputStream = CharStreams.fromString(SAMPLE_TEXT_1);
		let lexer = new TestIncremental1Lexer(inputStream);
		let tokenStream = new IncrementalTokenStream(lexer);
		let parser = new TestIncremental1Parser(tokenStream);
		const startingEpoch = parser.parserEpoch;
		const firstTree = parser.program();
		// Add the correct epoch to all expectations
		for (const expectation of CHILD_EXPECTATIONS_1) {
			expectation.epoch = startingEpoch;
		}
		// Make sure the parse tree text is right
		assert.strictEqual(firstTree.toStringTree(parser), EXPECTED_TREE_1);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 8);
		assert.strictEqual(firstTree.childCount, 5);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);
		verifyContextExpectations(
			parser,
			firstTree.children as IncrementalParserRuleContext[],
			CHILD_EXPECTATIONS_1,
		);
		// Add the correct epoch to all expectations
		for (const expectation of CHILD_EXPECTATIONS_2) {
			expectation.epoch = startingEpoch;
		}
		// Reparse with a delete
		const oldTokens = tokenStream.getTokens();
		inputStream = CharStreams.fromString(SAMPLE_DELETED_TEXT_2);
		lexer = new TestIncremental1Lexer(inputStream);
		tokenStream = new IncrementalTokenStream(lexer);
		// Note that the whitespace tokens must be marked even though they are hidden from the parser.
		const parserData = new IncrementalParserData(
			tokenStream,
			[
				{ changeType: TokenChangeType.REMOVED, oldToken: oldTokens[3] },
				{ changeType: TokenChangeType.REMOVED, oldToken: oldTokens[4] },
			],
			firstTree,
		);
		parser = new TestIncremental1Parser(tokenStream, parserData);
		const secondEpoch = parser.parserEpoch;
		const secondTree = parser.program();
		// Make sure the parse tree text is right
		assert.strictEqual(secondTree.toStringTree(parser), EXPECTED_TREE_2);

		// Make sure the parse tree looks correct
		assert.strictEqual(secondTree.start.tokenIndex, 0);
		assert.strictEqual(secondTree.stop!.tokenIndex, 6);
		assert.strictEqual(secondTree.childCount, 4);
		assert.ok(secondTree instanceof IncrementalParserRuleContext);

		// All data should have come from the original parser
		// Verify that and that the current epoch was incremented
		assert.strictEqual(secondTree.epoch, secondEpoch);
		verifyContextExpectations(
			parser,
			secondTree.children as IncrementalParserRuleContext[],
			CHILD_EXPECTATIONS_2,
		);
	});
	// Test that reparsing with an add reuses the non-added parts.
	it("testBasicIncrementalAddWithWhitespace", function () {
		// Create a parser and verify the result is sane
		let inputStream = CharStreams.fromString(SAMPLE_TEXT_1);
		let lexer = new TestIncremental1Lexer(inputStream);
		let tokenStream = new IncrementalTokenStream(lexer);
		let parser = new TestIncremental1Parser(tokenStream);
		const startingEpoch = parser.parserEpoch;
		const firstTree = parser.program();
		// Add the correct epoch to all expectations
		for (const expectation of CHILD_EXPECTATIONS_1) {
			expectation.epoch = startingEpoch;
		}
		// Make sure the parse tree text is right
		assert.strictEqual(firstTree.toStringTree(parser), EXPECTED_TREE_1);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 8);
		assert.strictEqual(firstTree.childCount, 5);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);
		verifyContextExpectations(
			parser,
			firstTree.children as IncrementalParserRuleContext[],
			CHILD_EXPECTATIONS_1,
		);

		// Reparse with a delete
		const oldTokens = tokenStream.getTokens();
		inputStream = CharStreams.fromString(SAMPLE_ADDED_TEXT_3);
		lexer = new TestIncremental1Lexer(inputStream);
		tokenStream = new IncrementalTokenStream(lexer);
		// Force load all tokens
		tokenStream.fill();
		// Note that the whitespace tokens must be marked even though they are hidden from the parser.
		const parserData = new IncrementalParserData(
			tokenStream,
			[
				{
					changeType: TokenChangeType.ADDED,
					newToken: tokenStream.get(9) as CommonToken,
				},
				{
					changeType: TokenChangeType.ADDED,
					newToken: tokenStream.get(10) as CommonToken,
				},
			],
			firstTree,
		);
		parser = new TestIncremental1Parser(tokenStream, parserData);
		const secondEpoch = parser.parserEpoch;
		// Add the correct epoch to all expectations
		for (const expectation of CHILD_EXPECTATIONS_3) {
			expectation.epoch = startingEpoch;
		}
		CHILD_EXPECTATIONS_3[
			CHILD_EXPECTATIONS_3.length - 1
		].epoch = secondEpoch;

		const secondTree = parser.program();
		// Make sure the parse tree text is right
		assert.strictEqual(secondTree.toStringTree(parser), EXPECTED_TREE_3);

		// Make sure the parse tree looks correct
		assert.strictEqual(secondTree.start.tokenIndex, 0);
		assert.strictEqual(secondTree.stop!.tokenIndex, 10);
		assert.strictEqual(secondTree.childCount, 6);
		assert.ok(secondTree instanceof IncrementalParserRuleContext);

		// All data should have come from the original parser
		// Verify that and that the current epoch was incremented
		assert.strictEqual(secondTree.epoch, secondEpoch);
		verifyContextExpectations(
			parser,
			secondTree.children as IncrementalParserRuleContext[],
			CHILD_EXPECTATIONS_3,
		);
	});

	// Test that the incremental parser works in non-incremental mode.
	it("testJavaIncrementalParse", function () {
		// Create a parser and verify the result is sane
		const inputStream = CharStreams.fromString(JAVA_PROGRAM_1);
		const lexer = new TestIncrementalJavaLexer(inputStream);
		const tokenStream = new IncrementalTokenStream(lexer);
		const parser = new TestIncrementalJavaParser(tokenStream);
		const startingEpoch = parser.parserEpoch;
		const firstTree = parser.compilationUnit();

		// Make sure the parse tree text is right
		assert.strictEqual(
			firstTree.toStringTree(parser),
			JAVA_EXPECTED_TREE_1,
		);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 26);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);
	});

	// Test that reparsing with no changes reuses the parse tree
	it("testJavaIncrementalReparse", function () {
		// Create a parser and verify the result is sane
		const inputStream = CharStreams.fromString(JAVA_PROGRAM_1);
		let lexer = new TestIncrementalJavaLexer(inputStream);
		let tokenStream = new IncrementalTokenStream(lexer);
		let parser = new TestIncrementalJavaParser(tokenStream);
		const startingEpoch = parser.parserEpoch;
		const firstTree = parser.compilationUnit();

		// Make sure the parse tree text is right
		assert.strictEqual(
			firstTree.toStringTree(parser),
			JAVA_EXPECTED_TREE_1,
		);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 26);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);

		// Reparse with no changesinputStream = CharStreams.fromString(JAVA_PROGRAM_1);
		lexer = new TestIncrementalJavaLexer(inputStream);
		tokenStream = new IncrementalTokenStream(lexer);
		const parserData = new IncrementalParserData(tokenStream, [], firstTree);
		parser = new TestIncrementalJavaParser(tokenStream, parserData);
		const secondTree = parser.compilationUnit();
		// Make sure the parse tree text is right
		assert.strictEqual(
			secondTree.toStringTree(parser),
			JAVA_EXPECTED_TREE_1,
		);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 26);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);

		// All data should have come from the original parser
		// Verify that and that the current epoch was incremented
		assert.strictEqual(secondTree.epoch, startingEpoch);
		// Verify the first and second trees are exactly the same.
		assert.deepStrictEqual(firstTree, secondTree);
	});
	// Test that reparsing with a changed token reuses everything but one piece of the parse tree
	it("testJavaReparseWithChange", function () {
		// Create a parser and verify the result is sane
		let inputStream = CharStreams.fromString(JAVA_PROGRAM_1);
		let lexer = new TestIncrementalJavaLexer(inputStream);
		let tokenStream = new IncrementalTokenStream(lexer);
		let parser = new TestIncrementalJavaParser(tokenStream);
		const startingEpoch = parser.parserEpoch;
		const firstTree = parser.compilationUnit();

		// Make sure the parse tree text is right
		assert.strictEqual(
			firstTree.toStringTree(parser),
			JAVA_EXPECTED_TREE_1,
		);

		// Make sure the parse tree looks correct
		assert.strictEqual(firstTree.start.tokenIndex, 0);
		assert.strictEqual(firstTree.stop!.tokenIndex, 26);
		assert.ok(firstTree instanceof IncrementalParserRuleContext);
		const oldTokens = tokenStream.getTokens();
		inputStream = CharStreams.fromString(JAVA_PROGRAM_2);
		lexer = new TestIncrementalJavaLexer(inputStream);
		tokenStream = new IncrementalTokenStream(lexer);
		tokenStream.fill();
		const parserData = new IncrementalParserData(
			tokenStream,
			[
				{
					changeType: TokenChangeType.CHANGED,
					newToken: tokenStream.get(21) as CommonToken,
					oldToken: oldTokens[21],
				},
			],
			firstTree,
		);
		parser = new TestIncrementalJavaParser(tokenStream, parserData);
		const secondEpoch = parser.parserEpoch;
		const secondTree = parser.compilationUnit();
		// Make sure the parse tree text is right
		assert.strictEqual(
			secondTree.toStringTree(parser),
			JAVA_EXPECTED_TREE_2,
		);

		// Make sure the parse tree looks correct
		assert.strictEqual(secondTree.start.tokenIndex, 0);
		assert.strictEqual(secondTree.stop!.tokenIndex, 26);
		assert.ok(secondTree instanceof IncrementalParserRuleContext);
		assert.strictEqual(secondTree.epoch, secondEpoch);
		// Set the epochs
		for (let i = 0; i < JAVA_PROGRAM_2_EXPECTATIONS.length - 1; ++i) {
			JAVA_PROGRAM_2_EXPECTATIONS[i].epoch = startingEpoch;
		}
		JAVA_PROGRAM_2_EXPECTATIONS[
			JAVA_PROGRAM_2_EXPECTATIONS.length - 1
		].epoch = secondEpoch;
		verifyXPathExpectations(
			parser,
			secondTree,
			JAVA_PROGRAM_2_EXPECTATIONS,
		);
	});
});
