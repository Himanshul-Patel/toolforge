package dev.himanshul.toolforge.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record JsonValidateResponse(boolean valid, Integer line, Integer column, String message) {}
