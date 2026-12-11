package dev.himanshul.toolforge.dto;

import tools.jackson.databind.JsonNode;

public record JsonDiffChangeDto(String path, String type, JsonNode oldValue, JsonNode newValue) {}
