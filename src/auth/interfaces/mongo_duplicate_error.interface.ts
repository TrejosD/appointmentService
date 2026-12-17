
interface MongoDuplicateError{
    code: number,
    keyValue?: Record<string, unknown>;
    message?: string;
}

export function isDuplicatedKeyError(error: unknown): error is MongoDuplicateError{
    return(
        typeof error === 'object' && error !== null && 'code' in error && (error as {code: unknown}).code === 11000
    );
}
