package com.chittu.app.exception;

// Raised when adding or reactivating a member would exceed app.chittu.max-active-members
public class MemberLimitExceededException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public MemberLimitExceededException(String detail) {
        super(detail);
    }
}
