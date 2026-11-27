#!/usr/bin/env node
/**
 * Nora 5.0 Local AI Corpus & Vector Index Trainer
 * Builds deterministic TF-style lexicon & vector graph weights from commands_summary.json,
 * noraTrainingData.js, and learningData.json with zero external network dependencies.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const { NORA_TRAINING_PAIRS, COMMANDS_CATALOG } = require(path.join(ROOT, 'src/utils/noraTrainingData'));
const { normalizeFuzzyText } = require(path.join(ROOT, 'src/utils/noraFuzzyNlp'));

function tokenize(text) {
    const rawTokens = String(text || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}/_-]+/gu, ' ')
        .trim()
        .split(/\s+/)
        .filter(w => w.length >= 2);
    const fuzzyTokens = normalizeFuzzyText(text).tokens || [];
    return Array.from(new Set([...rawTokens, ...fuzzyTokens]));
}

function buildVectors() {
    const lexiconSet = new Set();
    const documents = [];
    const now = Date.now();

    NORA_TRAINING_PAIRS.forEach((entry, index) => {
        const fullText = `${entry.q} ${entry.a} ${(entry.tags || []).join(' ')}`;
        const tokens = tokenize(fullText);
        const vector = {};
        tokens.forEach(tok => {
            lexiconSet.add(tok);
            vector[tok] = (vector[tok] || 0) + 1;
        });

        documents.push({
            id: `nora_train_${index + 1}`,
            question: entry.q,
            text: entry.a,
            tags: entry.tags || [],
            vector,
            timestamp: now
        });
    });

    const graphPath = path.join(ROOT, 'aura_vector_graph.json');
    const payload = {
        version: '5.0.0',
        trainedAt: new Date(now).toISOString(),
        commandCount: COMMANDS_CATALOG.length,
        documentCount: documents.length,
        lexiconCount: lexiconSet.size,
        documents,
        lexicon: Array.from(lexiconSet)
    };

    fs.writeFileSync(graphPath, JSON.stringify(payload, null, 2), 'utf8');
    console.log(`[Nora AI Trainer] Indexed ${documents.length} training pairs across ${COMMANDS_CATALOG.length} commands (${lexiconSet.size} unique tokens).`);
    console.log(`[Nora AI Trainer] Vector graph saved to: ${graphPath}`);
}

buildVectors();
