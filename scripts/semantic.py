"""Local sentence-pair inference. Read one JSON batch on stdin; emit only numeric signals."""
import json
import math
import pathlib
import sys

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


def main():
    root = pathlib.Path(sys.argv[1])
    tokenizer = Tokenizer.from_file(str(root / "tokenizer.json"))
    tokenizer.no_padding()
    tokenizer.no_truncation()
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    options.log_severity_level = 3
    session = ort.InferenceSession(
        str(root / "model.onnx"), options, providers=["CPUExecutionProvider"]
    )
    inputs = [item.name for item in session.get_inputs()]
    rows = []
    for premise, statement in json.load(sys.stdin):
        pair = tokenizer.encode(premise, statement)
        if len(pair.ids) > 512:
            rows.append(None)  # Cutting off a qualification can reverse the conclusion.
            continue
        fields = {
            "input_ids": pair.ids,
            "attention_mask": pair.attention_mask,
            "token_type_ids": pair.type_ids,
        }
        values = {name: np.asarray([fields[name]], dtype=np.int64) for name in inputs}
        logits = session.run(None, values)[0][0].tolist()
        weights = [math.exp(x - max(logits)) for x in logits]
        # Pinned model's label order: contradiction, entailment, neutral.
        rows.append([round(x / sum(weights), 5) for x in weights])
    json.dump(rows, sys.stdout, allow_nan=False)


if __name__ == "__main__":
    main()
