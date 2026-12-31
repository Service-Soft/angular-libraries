import { InputOption } from '@service-soft/ui/input';
import { BookkeepingAccountModel } from 'zibri-contract';

/**
 * The accounts of the books as the views name them and offer them to choose from.
 */
export abstract class BookkeepingAccountUtilities {
    /**
     * Gets what an account is called: its number and its name, like '1200 Bank'.
     * @param account - The account.
     * @returns The name.
     */
    static getLabel(account: Pick<BookkeepingAccountModel, 'number' | 'name'>): string {
        return `${account.number} ${account.name}`;
    }

    /**
     * Resolves the accounts to choose from: the open ones, in their order, and the one chosen already, also when it was
     * closed since, so it still shows.
     * @param accounts - The accounts of the books.
     * @param chosenId - The id of the account chosen already, if there is one.
     * @returns The options, named by getLabel.
     */
    static resolveOptions(accounts: BookkeepingAccountModel[], chosenId?: string): InputOption<string>[] {
        return accounts
            .filter(account => account.closedAt == undefined || account.id === chosenId)
            .map(account => ({ label: this.getLabel(account), value: account.id }));
    }
}