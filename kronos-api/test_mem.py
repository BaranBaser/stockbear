import torch
from model import Kronos, KronosTokenizer
import os
import psutil

process = psutil.Process(os.getpid())
print("Base memory:", process.memory_info().rss / 1024 / 1024, "MB")

device = "cpu"
tokenizer = KronosTokenizer.from_pretrained("NeoQuasar/Kronos-Tokenizer-base")
print("After tokenizer:", process.memory_info().rss / 1024 / 1024, "MB")

model = Kronos.from_pretrained("NeoQuasar/Kronos-small", torch_dtype=torch.float16, low_cpu_mem_usage=True)
print("After model (fp16):", process.memory_info().rss / 1024 / 1024, "MB")
