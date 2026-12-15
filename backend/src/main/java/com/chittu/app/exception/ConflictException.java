package com.chittu.app.exception;

// Generic business-rule conflict (HTTP 409), e.g. week already paid or member inactive
public class ConflictException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public ConflictException(String detail) {
        super(detail);
    }
}
