export const useInputValidator = () => {
    const isValidEmail = (email: string): boolean => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    };
    const isValidUrl = (url: string): boolean => {
        try
        {
            new URL(url);
            return true;
        }
        catch
        {
            return false;
        }
    };

    return {
        isValidUrl,
        isValidEmail,
    };
};
